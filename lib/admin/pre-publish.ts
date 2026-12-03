import type { Heading, Root as MdastRoot } from "mdast";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import {
  PER_VIAL_MIN_WORDS,
  REQUIRE_REVIEWER_TO_PUBLISH,
} from "@/lib/admin/config";
import {
  inspectOutboundLinksInText,
  inspectOutboundUrl,
  type OutboundLinkViolation,
} from "@/lib/content/outbound-links";
import { countWords } from "@/lib/data/formatters";
import {
  PRICE_CHECK_MAX_AGE_DAYS,
  daysSincePriceCheck,
} from "@/lib/peptides/cost";
import { COMPARISON_MIN_WORDS } from "@/lib/schemas/comparison";

export type PrePublishEntityType =
  | "peptides"
  | "blends"
  | "goals"
  | "comparisons"
  | "glossary"
  | "posts"
  | "pages"
  | "regulatory"
  | "people"
  | "corrections"
  | "per-vial"
  | "cost";

export type PrePublishCheckId =
  | "single-h1"
  | "meta-description"
  | "comparison-word-count"
  | "per-vial-word-count"
  | "cost-price-data"
  | "no-empty-sections"
  | "medical-review"
  | "outbound-links";

export type PrePublishCheckStatus = "pass" | "warning" | "fail";

export interface PrePublishCheckItem {
  id: PrePublishCheckId;
  label: string;
  status: PrePublishCheckStatus;
  message: string;
}

export interface PrePublishChecklistResult {
  canPublish: boolean;
  checks: PrePublishCheckItem[];
  blockers: PrePublishCheckItem[];
  warnings: PrePublishCheckItem[];
  wordCount: number;
}

export interface PrePublishDocumentInput {
  entityType: PrePublishEntityType;
  /** Title, name, or term providing the single page H1. */
  title?: string | null;
  /** Meta description for public pages. */
  metaDescription?: string | null;
  /** Primary Markdown body (or `notes` for blends). */
  markdown?: string | null;
  /** Extra prose strings included in outbound-link checks and word counts. */
  additionalProse?: readonly (string | null | undefined)[];
  /** Structured external source URLs validated against the source allowlist. */
  sourceUrls?: readonly (string | null | undefined)[];
  /** External URLs checked for tracking parameters only (e.g. licence lookup). */
  nonSourceUrls?: readonly (string | null | undefined)[];
  /** FAQ items checked for non-empty Q/A and allowed links. */
  faqs?: ReadonlyArray<{ question?: string | null; answer?: string | null }>;
  /** Linked medical reviewer ObjectId (optional while D2 is open). */
  reviewer?: string | null;
  /** Date of last medical review. */
  lastReviewed?: Date | string | null;
  /** Required structured sections checked for empty strings. */
  requiredSections?: ReadonlyArray<{ label: string; value?: string | null }>;
  /** Cost explainers: the price ranges the page shows, each with its source. */
  priceRanges?: ReadonlyArray<{
    sourceUrl?: string | null;
    sourceLabel?: string | null;
  }>;
  /** Cost explainers: the date the prices were checked. */
  priceCheckedDate?: Date | string | null;
}

export interface PrePublishChecklistOptions {
  /** Override `REQUIRE_REVIEWER_TO_PUBLISH` (defaults to `lib/admin/config.ts`). */
  requireReviewerToPublish?: boolean;
  /** Optional allowlist override for tests. */
  allowedSourceDomains?: readonly string[];
  /** Today, for the cost-explainer price-age check. Defaults to the current time. */
  now?: Date;
}

const PAGE_ENTITIES = new Set<PrePublishEntityType>([
  "peptides",
  "blends",
  "goals",
  "comparisons",
  "glossary",
  "posts",
  "pages",
  "per-vial",
  "cost",
]);

const HEALTH_ENTITIES = new Set<PrePublishEntityType>([
  "peptides",
  "blends",
  "goals",
  "comparisons",
  "glossary",
  "posts",
  "pages",
  "per-vial",
  "cost",
]);

function extractNodeText(node: {
  value?: string;
  children?: unknown[];
}): string {
  if (typeof node.value === "string") return node.value;
  if (!Array.isArray(node.children)) return "";
  return node.children
    .map((child) =>
      extractNodeText(child as { value?: string; children?: unknown[] }),
    )
    .join("");
}

function parseMarkdownAst(markdown: string): MdastRoot {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkDirective)
    .parse(markdown) as MdastRoot;
}

/**
 * Inspects a Markdown AST for:
 * - H1 headings (`# Heading` or setext `===`) inside body prose
 * - Empty sections (a heading with no non-heading content before the next
 *   heading of equal or higher level, or before end of document)
 */
export function inspectMarkdownStructure(markdown: string): {
  h1Headings: string[];
  emptyHeadings: string[];
} {
  if (!markdown.trim()) {
    return { h1Headings: [], emptyHeadings: [] };
  }

  const tree = parseMarkdownAst(markdown);
  const children = tree.children;
  const h1Headings: string[] = [];
  const emptyHeadings: string[] = [];

  for (let i = 0; i < children.length; i += 1) {
    const node = children[i];
    if (!node || node.type !== "heading") continue;
    const heading = node as Heading;
    const label = extractNodeText(heading).trim() || "(untitled heading)";

    if (heading.depth === 1) {
      h1Headings.push(label);
    }

    // Walk forward until the next heading of equal or higher level (depth <= heading.depth).
    let hasContent = false;
    for (let j = i + 1; j < children.length; j += 1) {
      const sibling = children[j];
      if (!sibling) continue;
      if (sibling.type === "heading") {
        if ((sibling as Heading).depth <= heading.depth) {
          break;
        }
        continue;
      }
      // Any non-heading block (paragraph, list, table, blockquote, directive, code, thematicBreak)
      if (sibling.type !== "thematicBreak") {
        hasContent = true;
        break;
      }
    }

    if (!hasContent) {
      emptyHeadings.push(label);
    }
  }

  return { h1Headings, emptyHeadings };
}

function isValidDateInput(value: Date | string | null | undefined): boolean {
  if (!value) return false;
  const parsed = value instanceof Date ? value : new Date(value);
  return !Number.isNaN(parsed.getTime());
}

/**
 * Runs the Stage 4 pre-publish checklist on a document.
 * Called both live in the admin editor UI and authoritatively inside Server
 * Actions before setting `status = "published"`.
 */
export function runPrePublishChecklist(
  input: PrePublishDocumentInput,
  options: PrePublishChecklistOptions = {},
): PrePublishChecklistResult {
  const requireReviewer =
    options.requireReviewerToPublish ?? REQUIRE_REVIEWER_TO_PUBLISH;
  const checks: PrePublishCheckItem[] = [];
  const isPage = PAGE_ENTITIES.has(input.entityType);
  const isHealth = HEALTH_ENTITIES.has(input.entityType);

  const markdown = input.markdown ?? "";
  const extraProse = (input.additionalProse ?? []).filter(
    (s): s is string => typeof s === "string" && s.trim().length > 0,
  );
  const combinedWordCount = countWords([markdown, ...extraProse].join("\n\n"));

  const structure = isPage
    ? inspectMarkdownStructure(markdown)
    : { h1Headings: [], emptyHeadings: [] };

  // 1. One H1
  if (isPage) {
    const title = input.title?.trim() ?? "";
    if (!title) {
      checks.push({
        id: "single-h1",
        label: "Single H1",
        status: "fail",
        message: "Title / name is empty; the page template needs one H1.",
      });
    } else if (structure.h1Headings.length > 0) {
      checks.push({
        id: "single-h1",
        label: "Single H1",
        status: "fail",
        message: `Remove H1 heading(s) from body Markdown (${structure.h1Headings.join(", ")}); use ## or ### instead.`,
      });
    } else {
      checks.push({
        id: "single-h1",
        label: "Single H1",
        status: "pass",
        message: "Title provides the sole H1 and body starts at H2 or lower.",
      });
    }
  }

  // 2. Meta description
  if (isPage) {
    const desc = input.metaDescription?.trim() ?? "";
    if (!desc) {
      checks.push({
        id: "meta-description",
        label: "Meta description",
        status: "fail",
        message: "Add a meta description before publishing.",
      });
    } else if (desc.length > 320) {
      checks.push({
        id: "meta-description",
        label: "Meta description",
        status: "fail",
        message: `Meta description is ${desc.length} characters (maximum 320).`,
      });
    } else {
      checks.push({
        id: "meta-description",
        label: "Meta description",
        status: "pass",
        message: `Meta description set (${desc.length} characters).`,
      });
    }
  }

  // 3. Compare pages >= 600 words
  if (input.entityType === "comparisons") {
    if (combinedWordCount < COMPARISON_MIN_WORDS) {
      checks.push({
        id: "comparison-word-count",
        label: "Comparison length",
        status: "fail",
        message: `Comparison has ${combinedWordCount} words; at least ${COMPARISON_MIN_WORDS} words are required to publish.`,
      });
    } else {
      checks.push({
        id: "comparison-word-count",
        label: "Comparison length",
        status: "pass",
        message: `${combinedWordCount} words (meets ${COMPARISON_MIN_WORDS}-word minimum).`,
      });
    }
  }

  // 4. Per-vial pages >= 200 unique words (Stage 12 / P1)
  if (input.entityType === "per-vial") {
    if (combinedWordCount < PER_VIAL_MIN_WORDS) {
      checks.push({
        id: "per-vial-word-count",
        label: "Per-vial unique copy",
        status: "fail",
        message: `Per-vial page has ${combinedWordCount} words; at least ${PER_VIAL_MIN_WORDS} unique words are required to publish.`,
      });
    } else {
      checks.push({
        id: "per-vial-word-count",
        label: "Per-vial unique copy",
        status: "pass",
        message: `${combinedWordCount} words (meets ${PER_VIAL_MIN_WORDS}-word minimum).`,
      });
    }
  }

  // 4b. Cost explainers: price ranges, a checked date, and a named non-seller source for each range
  if (input.entityType === "cost") {
    const ranges = input.priceRanges ?? [];
    const problems: string[] = [];
    if (ranges.length === 0) {
      problems.push("add at least one price range");
    }
    const checkedAge = daysSincePriceCheck(
      input.priceCheckedDate instanceof Date
        ? input.priceCheckedDate
        : input.priceCheckedDate
          ? new Date(input.priceCheckedDate)
          : null,
      options.now ?? new Date(),
    );
    if (checkedAge === null) {
      problems.push("set the date the prices were checked");
    }
    // Every range names a public, non-seller source, by link or by name.
    const unsourced = ranges.filter(
      (range) => !range.sourceUrl?.trim() && !range.sourceLabel?.trim(),
    ).length;
    if (ranges.length > 0 && unsourced > 0) {
      problems.push(
        `${unsourced} price range${unsourced === 1 ? " has" : "s have"} no named source (add a public, non-seller source name or link)`,
      );
    }
    const unlinked = ranges.filter((range) => !range.sourceUrl?.trim()).length;

    if (problems.length > 0) {
      checks.push({
        id: "cost-price-data",
        label: "Cost data",
        status: "fail",
        message: `Cost page needs price data: ${problems.join("; ")}.`,
      });
    } else if (checkedAge !== null && checkedAge > PRICE_CHECK_MAX_AGE_DAYS) {
      checks.push({
        id: "cost-price-data",
        label: "Cost data",
        status: "warning",
        message: `Prices were last checked ${checkedAge} days ago (over ${PRICE_CHECK_MAX_AGE_DAYS}). Re-check them and update the date.`,
      });
    } else if (unlinked > 0) {
      checks.push({
        id: "cost-price-data",
        label: "Cost data",
        status: "warning",
        message: `${unlinked} price range${unlinked === 1 ? " has" : "s have"} a source name but no link. Add one where the source has a stable public page.`,
      });
    } else {
      checks.push({
        id: "cost-price-data",
        label: "Cost data",
        status: "pass",
        message: `${ranges.length} price range${ranges.length === 1 ? "" : "s"}, each with a source and a checked date.`,
      });
    }
  }

  // 5. No empty sections
  const emptyReasons: string[] = [];
  if (isPage && !markdown.trim()) {
    emptyReasons.push("Markdown body is empty");
  }
  for (const heading of structure.emptyHeadings) {
    emptyReasons.push(`Empty section under heading "${heading}"`);
  }
  for (const req of input.requiredSections ?? []) {
    if (!req.value || req.value.trim().length === 0) {
      emptyReasons.push(`${req.label} is empty`);
    }
  }
  const blankFaqIndex = (input.faqs ?? []).findIndex(
    (faq) => !faq.question?.trim() || !faq.answer?.trim(),
  );
  if (blankFaqIndex !== -1) {
    emptyReasons.push(`FAQ #${blankFaqIndex + 1} has an empty question or answer`);
  }

  if (emptyReasons.length > 0) {
    checks.push({
      id: "no-empty-sections",
      label: "No empty sections",
      status: "fail",
      message: emptyReasons.join("; "),
    });
  } else {
    checks.push({
      id: "no-empty-sections",
      label: "No empty sections",
      status: "pass",
      message: "All required fields and Markdown sections contain content.",
    });
  }

  // 6. Reviewer + lastReviewed on health pages (warning while D2 is open unless REQUIRE_REVIEWER_TO_PUBLISH is true)
  if (isHealth) {
    const hasReviewer = Boolean(input.reviewer?.trim());
    const hasReviewedDate = isValidDateInput(input.lastReviewed);

    if (hasReviewer && hasReviewedDate) {
      checks.push({
        id: "medical-review",
        label: "Medical review",
        status: "pass",
        message: "Reviewer and last reviewed date are both set.",
      });
    } else {
      const missingParts = [
        !hasReviewer ? "medical reviewer" : null,
        !hasReviewedDate ? "lastReviewed date" : null,
      ].filter(Boolean);
      const missingText = missingParts.join(" and ");

      checks.push({
        id: "medical-review",
        label: "Medical review",
        status: requireReviewer ? "fail" : "warning",
        message: requireReviewer
          ? `Missing ${missingText}. Health pages require a reviewer and review date before publishing.`
          : `Missing ${missingText}. Warning only while Decision D2 is open (REQUIRE_REVIEWER_TO_PUBLISH = false).`,
      });
    }
  }

  // 7. No outbound links to sellers, affiliates, or disallowed domains
  const violations: OutboundLinkViolation[] = [];
  const textsToScan: string[] = [
    markdown,
    ...extraProse,
    ...(input.faqs ?? []).flatMap((faq) => [
      faq.question ?? "",
      faq.answer ?? "",
    ]),
  ];

  for (const text of textsToScan) {
    violations.push(
      ...inspectOutboundLinksInText(text, options.allowedSourceDomains),
    );
  }
  for (const url of input.sourceUrls ?? []) {
    if (url && url.trim()) {
      violations.push(
        ...inspectOutboundUrl(url, {
          allowlist: options.allowedSourceDomains,
        }),
      );
    }
  }
  for (const url of input.nonSourceUrls ?? []) {
    if (url && url.trim()) {
      violations.push(
        ...inspectOutboundUrl(url, {
          allowlist: options.allowedSourceDomains,
          skipDomainCheck: true,
        }),
      );
    }
  }

  if (violations.length > 0) {
    const uniqueDetails = Array.from(
      new Set(violations.map((v) => `${v.detail} (${v.url})`)),
    );
    const preview = uniqueDetails.slice(0, 3).join("; ");
    const extraCount =
      uniqueDetails.length > 3 ? ` (+${uniqueDetails.length - 3} more)` : "";
    checks.push({
      id: "outbound-links",
      label: "Outbound links",
      status: "fail",
      message: `${preview}${extraCount}`,
    });
  } else {
    checks.push({
      id: "outbound-links",
      label: "Outbound links",
      status: "pass",
      message: "All outbound links use approved source domains with no tracking parameters.",
    });
  }

  const blockers = checks.filter((c) => c.status === "fail");
  const warnings = checks.filter((c) => c.status === "warning");

  return {
    canPublish: blockers.length === 0,
    checks,
    blockers,
    warnings,
    wordCount: combinedWordCount,
  };
}
