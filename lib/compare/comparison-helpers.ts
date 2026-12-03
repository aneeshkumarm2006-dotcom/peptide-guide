import type { ReferenceItem } from "@/components/site/references-list";
import type { TocItem } from "@/components/site/sticky-toc";
import { comparisonToChecklistInput } from "@/lib/admin/checklist-mappers";
import {
  runPrePublishChecklist,
  type PrePublishChecklistResult,
} from "@/lib/admin/pre-publish";
import type { ComparisonDetailDTO, PeptideDetailDTO, StudyDTO } from "@/lib/data/types";
import { formatPeptideCostSummary } from "@/lib/goals/goal-helpers";
import { extractMarkdownToc } from "@/lib/markdown/index";
import type { MarkdownCitationTarget } from "@/lib/markdown/plugins";
import {
  buildPeptideReferences,
  getVisibleLabelDoses,
} from "@/lib/peptides/profile-sections";
import {
  COMPARISON_MIN_WORDS,
  SLUG_REGEX,
  type FaqItemInput,
} from "@/lib/schemas/index";

export interface ParsedComparisonSlug {
  left: string;
  right: string;
}

export interface ComparisonPublishabilityInput {
  title?: string | null;
  metaDescription?: string | null;
  verdictSummary?: string | null;
  body?: string | null;
  faqs?: readonly FaqItemInput[];
  reviewer?: string | null;
  lastReviewed?: Date | string | null;
}

export interface ComparisonPublishabilityResult {
  canPublish: boolean;
  meetsWordMinimum: boolean;
  wordCount: number;
  minWords: number;
  checklist: PrePublishChecklistResult;
}

export type ComparisonRowDescriptor =
  | {
      id: string;
      metric: string;
      kind: "text";
      valueA: string;
      valueB: string;
      mono?: boolean;
    }
  | {
      id: "evidence-grade";
      metric: string;
      kind: "evidence";
      gradeA: PeptideDetailDTO["evidenceGrade"];
      gradeB: PeptideDetailDTO["evidenceGrade"];
      noteA?: string;
      noteB?: string;
    }
  | {
      id: "legal-status";
      metric: string;
      kind: "legal";
      statusA: PeptideDetailDTO["legalStatus"];
      statusB: PeptideDetailDTO["legalStatus"];
      rxA: boolean;
      rxB: boolean;
      wadaA: string;
      wadaB: string;
    };

/**
 * Parses a `{a}-vs-{b}` comparison slug into its two peptide slug segments.
 * Returns null if the slug does not contain exactly one `-vs-` separator or
 * either segment fails `SLUG_REGEX` or duplicates the other side.
 */
export function parseComparisonSlug(slug: string): ParsedComparisonSlug | null {
  const normalized = slug.trim().toLowerCase();
  const parts = normalized.split("-vs-");
  if (parts.length !== 2) return null;

  const left = parts[0]?.trim() ?? "";
  const right = parts[1]?.trim() ?? "";
  if (!left || !right || left === right) return null;
  if (!SLUG_REGEX.test(left) || !SLUG_REGEX.test(right)) return null;

  return { left, right };
}

/**
 * Deterministic canonical slug ordering for peptide comparisons: alphabetical
 * ASCII ordering (`a < b` => `{a}-vs-{b}`).
 */
export function canonicalComparisonSlug(slugA: string, slugB: string): string {
  const a = slugA.trim().toLowerCase();
  const b = slugB.trim().toLowerCase();
  return a <= b ? `${a}-vs-${b}` : `${b}-vs-${a}`;
}

/** Returns the reversed `{b}-vs-{a}` slug for any valid `{a}-vs-{b}` slug. */
export function reverseComparisonSlug(slug: string): string | null {
  const parsed = parseComparisonSlug(slug);
  if (!parsed) return null;
  return `${parsed.right}-vs-${parsed.left}`;
}

/** Checks whether `slug` matches the canonical alphabetical slug for `slugA` and `slugB`. */
export function isCanonicalComparisonSlug(
  slug: string,
  slugA: string,
  slugB: string,
): boolean {
  return slug.trim().toLowerCase() === canonicalComparisonSlug(slugA, slugB);
}

/**
 * Reuses the Stage 4 admin pre-publish checklist (`runPrePublishChecklist` +
 * `comparisonToChecklistInput`) so admin publishing, seed validation, and
 * public reads all enforce the exact same 600-word and quality bar.
 */
export function evaluateComparisonPublishability(
  input: ComparisonPublishabilityInput,
): ComparisonPublishabilityResult {
  const checklist = runPrePublishChecklist(
    comparisonToChecklistInput({
      title: input.title ?? "",
      metaDescription: input.metaDescription ?? "",
      verdictSummary: input.verdictSummary ?? "",
      body: input.body ?? "",
      faqs: input.faqs ? [...input.faqs] : [],
      reviewer: input.reviewer ?? null,
      lastReviewed:
        input.lastReviewed instanceof Date
          ? input.lastReviewed
          : input.lastReviewed
            ? new Date(input.lastReviewed)
            : null,
    }),
  );

  const hasWordBlocker = checklist.blockers.some(
    (b) => b.id === "comparison-word-count",
  );

  return {
    canPublish: checklist.canPublish,
    meetsWordMinimum: !hasWordBlocker && checklist.wordCount >= COMPARISON_MIN_WORDS,
    wordCount: checklist.wordCount,
    minWords: COMPARISON_MIN_WORDS,
    checklist,
  };
}

function summarizePeptideType(peptide: PeptideDetailDTO): string {
  const base = peptide.chemicalClass?.trim() || peptide.category;
  return peptide.isPeptide ? base : `Not a peptide — ${base}`;
}

/**
 * PRD §9 compliant dose summary: label doses for approved drugs ONLY;
 * cited study doses clearly labelled as study doses for research compounds.
 */
function summarizePeptideDose(peptide: PeptideDetailDTO): string {
  const labelDoses = getVisibleLabelDoses(peptide);
  if (labelDoses.length > 0) {
    const primary = labelDoses[0]!;
    return `Label dose: ${primary.dose} (${primary.schedule.toLowerCase()})`;
  }

  if (peptide.studyDoseRanges.length > 0) {
    const primary = peptide.studyDoseRanges[0]!;
    return `Study dose: ${primary.doseRange} (${primary.citation})`;
  }

  return "No established human dosing schedule";
}

function summarizeSideEffects(peptide: PeptideDetailDTO): string {
  if (peptide.sideEffects.length === 0) {
    return "Human safety profile not established";
  }
  return peptide.sideEffects
    .slice(0, 3)
    .map((item) => item.name)
    .join(", ");
}

/**
 * Builds the PRD §7 side-by-side comparison table descriptors:
 * type, mechanism, evidence grade, typical dose, route, half-life,
 * side effects, legal status, and neutral cost range.
 */
export function buildComparisonRowDescriptors(
  peptideA: PeptideDetailDTO,
  peptideB: PeptideDetailDTO,
): ComparisonRowDescriptor[] {
  return [
    {
      id: "type",
      metric: "Type",
      kind: "text",
      valueA: summarizePeptideType(peptideA),
      valueB: summarizePeptideType(peptideB),
    },
    {
      id: "mechanism",
      metric: "Mechanism",
      kind: "text",
      valueA: peptideA.mechanism,
      valueB: peptideB.mechanism,
    },
    {
      id: "evidence-grade",
      metric: "Evidence grade",
      kind: "evidence",
      gradeA: peptideA.evidenceGrade,
      gradeB: peptideB.evidenceGrade,
      noteA: peptideA.evidenceSummary,
      noteB: peptideB.evidenceSummary,
    },
    {
      id: "typical-dose",
      metric: "Typical dose",
      kind: "text",
      valueA: summarizePeptideDose(peptideA),
      valueB: summarizePeptideDose(peptideB),
    },
    {
      id: "route",
      metric: "Route",
      kind: "text",
      valueA: peptideA.routes.join(" · ") || "—",
      valueB: peptideB.routes.join(" · ") || "—",
    },
    {
      id: "half-life",
      metric: "Half-life",
      kind: "text",
      valueA: peptideA.halfLife || "—",
      valueB: peptideB.halfLife || "—",
      mono: true,
    },
    {
      id: "side-effects",
      metric: "Key side effects",
      kind: "text",
      valueA: summarizeSideEffects(peptideA),
      valueB: summarizeSideEffects(peptideB),
    },
    {
      id: "legal-status",
      metric: "Legal status",
      kind: "legal",
      statusA: peptideA.legalStatus,
      statusB: peptideB.legalStatus,
      rxA: peptideA.rxRequired,
      rxB: peptideB.rxRequired,
      wadaA: peptideA.wadaStatus,
      wadaB: peptideB.wadaStatus,
    },
    {
      id: "cost-range",
      metric: "Typical cost range",
      kind: "text",
      valueA: formatPeptideCostSummary(peptideA.priceRanges),
      valueB: formatPeptideCostSummary(peptideB.priceRanges),
      mono: true,
    },
  ];
}

function collectComparisonStudies(
  peptideA: PeptideDetailDTO,
  peptideB: PeptideDetailDTO,
): StudyDTO[] {
  const bySlug = new Map<string, StudyDTO>();
  for (const study of [...peptideA.studies, ...peptideB.studies]) {
    if (!bySlug.has(study.slug)) {
      bySlug.set(study.slug, study);
    }
  }
  return Array.from(bySlug.values()).sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return a.title.localeCompare(b.title);
  });
}

/** Compiles deduplicated references across both compared compounds, listing peer-reviewed studies before regulatory/label notices. */
export function buildComparisonReferences(
  peptideA: PeptideDetailDTO,
  peptideB: PeptideDetailDTO,
): ReferenceItem[] {
  const studyRefs: ReferenceItem[] = collectComparisonStudies(
    peptideA,
    peptideB,
  ).map((study) => ({
    id: study.slug,
    authors: study.authors ?? study.shortName ?? "Primary study",
    title: study.title,
    source: study.journal ?? "Peer-reviewed publication",
    year: study.year,
    pmid: study.pmid ?? undefined,
    doi: study.doi ?? undefined,
    url: study.url,
  }));

  const combined = [
    ...studyRefs,
    ...buildPeptideReferences(peptideA),
    ...buildPeptideReferences(peptideB),
  ];

  const deduped: ReferenceItem[] = [];
  const seenIds = new Set<string>();
  const seenUrls = new Set<string>();

  for (const item of combined) {
    if (seenIds.has(item.id)) continue;
    if (item.url && seenUrls.has(item.url)) continue;
    seenIds.add(item.id);
    if (item.url) seenUrls.add(item.url);
    deduped.push(item);
  }

  return deduped;
}

export function buildComparisonCitationTargets(
  peptideA: PeptideDetailDTO,
  peptideB: PeptideDetailDTO,
  references: readonly ReferenceItem[],
): MarkdownCitationTarget[] {
  const indexById = new Map<string, number>();
  references.forEach((ref, idx) => {
    indexById.set(ref.id, idx + 1);
  });

  const targets: MarkdownCitationTarget[] = [];
  for (const study of collectComparisonStudies(peptideA, peptideB)) {
    const index = indexById.get(study.slug);
    if (!index) continue;
    targets.push({
      id: study.slug,
      index,
      slug: study.slug,
      pmid: study.pmid,
      doi: study.doi,
      label: `${study.shortName ?? study.title} (${study.year})`,
    });
  }
  return targets;
}

export function buildComparisonToc(
  comparison: ComparisonDetailDTO,
  options: {
    hasRelated: boolean;
    referencesCount: number;
  },
): TocItem[] {
  const toc: TocItem[] = [
    { id: "direct-answer", label: "Direct answer" },
    { id: "side-by-side", label: "Side-by-side table" },
  ];

  for (const heading of extractMarkdownToc(comparison.body, 2)) {
    if (!toc.some((item) => item.id === heading.id)) {
      toc.push(heading);
    }
  }

  if (options.hasRelated) {
    toc.push({ id: "related-links", label: "Related reading & tools" });
  }

  if (comparison.faqs.length > 0) {
    toc.push({ id: "faq", label: "FAQ" });
  }

  if (options.referencesCount > 0) {
    toc.push({ id: "references", label: "References" });
  }

  return toc;
}
