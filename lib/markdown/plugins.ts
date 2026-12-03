import type { Element, ElementContent, Root as HastRoot, Text as HastText } from "hast";
import type { Paragraph, PhrasingContent, Root as MdastRoot, Text as MdastText } from "mdast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";
import type { AutoLinkEntry } from "@/lib/data/types";

interface DirectiveNode {
  type: "containerDirective" | "leafDirective" | "textDirective";
  name: string;
  attributes?: Record<string, string | null | undefined>;
  children: Array<{
    type: string;
    data?: { directiveLabel?: boolean };
    children?: PhrasingContent[];
    value?: string;
  }>;
  data?: {
    hName?: string;
    hProperties?: Record<string, string | undefined>;
  };
}

function extractPlainText(nodes: readonly { type: string; value?: string; children?: unknown[] }[]): string {
  let result = "";
  for (const node of nodes) {
    if (typeof node.value === "string") {
      result += node.value;
    } else if (Array.isArray(node.children)) {
      result += extractPlainText(
        node.children as readonly { type: string; value?: string; children?: unknown[] }[],
      );
    }
  }
  return result.trim();
}

/**
 * Remark plugin converting `:::takeaways` and `:::callout` container directives
 * into custom HAST elements (`mpg-takeaways`, `mpg-callout`) rendered via our
 * Stage 2 KeyTakeaways component.
 */
export const remarkCustomBlocks: Plugin<[], MdastRoot> = () => {
  return (tree) => {
    visit(tree, (rawNode, index, parent) => {
      const node = rawNode as unknown as DirectiveNode;

      // Preserve inline colon tokens (such as clinical ratios like "2:1" or
      // timestamps like "10:30") as plain text rather than letting
      // remark-rehype turn unrecognised textDirective nodes into <div> inside <p>.
      if (node.type === "textDirective") {
        if (!parent || typeof index !== "number") return;
        const label =
          node.children.length > 0
            ? `[${extractPlainText(node.children)}]`
            : "";
        const literal: MdastText = {
          type: "text",
          value: `:${node.name}${label}`,
        };
        (parent.children as unknown[]).splice(index, 1, literal);
        return index + 1;
      }

      if (node.type !== "containerDirective") return;

      if (node.name !== "takeaways" && node.name !== "callout") {
        return;
      }

      let labelTitle: string | undefined;
      if (
        node.children.length > 0 &&
        node.children[0]?.data?.directiveLabel === true
      ) {
        const labelNode = node.children.shift();
        if (labelNode?.children) {
          const text = extractPlainText(
            labelNode.children as readonly { type: string; value?: string; children?: unknown[] }[],
          );
          if (text) labelTitle = text;
        }
      }

      const attrs = node.attributes ?? {};
      const title = attrs.title?.trim() || labelTitle;
      const eyebrow = attrs.eyebrow?.trim() || undefined;

      if (node.name === "takeaways") {
        node.data = {
          hName: "mpg-takeaways",
          hProperties: {
            ...(title ? { title } : {}),
            ...(eyebrow ? { eyebrow } : {}),
          },
        };
        return;
      }

      const rawVariant = (attrs.variant ?? attrs.type ?? "note")
        .trim()
        .toLowerCase();
      const variant =
        rawVariant === "caution" || rawVariant === "warning"
          ? "caution"
          : "note";

      node.data = {
        hName: "mpg-callout",
        hProperties: {
          variant,
          ...(title ? { title } : {}),
          ...(eyebrow ? { eyebrow } : {}),
        },
      };
    });
  };
};

const CALCULATOR_SHORTCODE_REGEX = /^\{\{\s*calculator\b([^}]*)\}\}$/i;
const ATTR_PAIR_REGEX = /([a-zA-Z][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+))/g;

function parseShortcodeAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of raw.matchAll(ATTR_PAIR_REGEX)) {
    const key = match[1]?.toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    if (key) {
      attrs[key] = value.trim();
    }
  }
  return attrs;
}

export interface CalculatorEmbedPluginOptions {
  suppress?: boolean;
}

/**
 * Remark plugin turning standalone `{{calculator peptide="..."}}` paragraphs
 * into `<mpg-calculator>` HAST elements while leaving fenced/inline code untouched.
 * When `suppress: true`, strips the standalone shortcode so templates with a
 * dedicated Reconstitution section do not render a duplicate widget.
 */
export const remarkCalculatorEmbeds: Plugin<
  [CalculatorEmbedPluginOptions?],
  MdastRoot
> = (options = {}) => {
  const suppress = Boolean(options.suppress);

  return (tree) => {
    visit(tree, "paragraph", (node: Paragraph, index, parent) => {
      if (!parent || typeof index !== "number") return;
      if (node.children.length !== 1) return;

      const onlyChild = node.children[0];
      if (!onlyChild || onlyChild.type !== "text") return;

      const raw = (onlyChild as MdastText).value.trim();
      const match = CALCULATOR_SHORTCODE_REGEX.exec(raw);
      if (!match) return;

      if (suppress) {
        parent.children.splice(index, 1);
        return index;
      }

      const attrs = parseShortcodeAttributes(match[1] ?? "");

      const embedNode = {
        type: "mpgCalculator",
        data: {
          hName: "mpg-calculator",
          hProperties: {
            ...(attrs.peptide ? { peptide: attrs.peptide } : {}),
            ...(attrs.vial ? { vial: attrs.vial } : {}),
            ...(attrs.water ? { water: attrs.water } : {}),
            ...(attrs.dose ? { dose: attrs.dose } : {}),
          },
        },
      };

      parent.children.splice(index, 1, embedNode as unknown as Paragraph);
    });
  };
};

export interface MarkdownCitationTarget {
  id: string;
  index: number;
  slug?: string;
  pmid?: string | null;
  doi?: string | null;
  label: string;
}

export interface InlineCitationsPluginOptions {
  citations?: readonly MarkdownCitationTarget[];
}

const INLINE_CITATION_REGEX = /\[\^([A-Za-z0-9][A-Za-z0-9._:/-]*)\]/g;

/**
 * Rehype plugin converting inline `[^pmid-...]`, `[^doi-...]`, or `[^slug]`
 * citation markers in body text into accessible superscript links targeting
 * `#ref-{id}` in the page's ReferencesList (or PubMed/DOI if external).
 */
export const rehypeInlineCitations: Plugin<
  [InlineCitationsPluginOptions?],
  HastRoot
> = (options = {}) => {
  const citations = options.citations ?? [];

  function resolveTarget(markerId: string): {
    href: string;
    text: string;
    title: string;
    external: boolean;
  } | null {
    const trimmed = markerId.trim();
    const lower = trimmed.toLowerCase();

    if (lower.startsWith("pmid-")) {
      const pmid = trimmed.slice(5).trim();
      const matched = citations.find((c) => c.pmid === pmid);
      if (matched) {
        return {
          href: `#ref-${matched.id}`,
          text: `[${matched.index}]`,
          title: `Reference ${matched.index}: ${matched.label}`,
          external: false,
        };
      }
      if (/^\d+$/.test(pmid)) {
        return {
          href: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
          text: `[PMID ${pmid}]`,
          title: `PubMed record PMID ${pmid}`,
          external: true,
        };
      }
      return null;
    }

    if (lower.startsWith("doi-")) {
      const doi = trimmed.slice(4).trim().toLowerCase();
      const matched = citations.find(
        (c) => c.doi?.trim().toLowerCase() === doi,
      );
      if (matched) {
        return {
          href: `#ref-${matched.id}`,
          text: `[${matched.index}]`,
          title: `Reference ${matched.index}: ${matched.label}`,
          external: false,
        };
      }
      if (doi.startsWith("10.")) {
        return {
          href: `https://doi.org/${trimmed.slice(4).trim()}`,
          text: "[DOI]",
          title: `DOI ${trimmed.slice(4).trim()}`,
          external: true,
        };
      }
      return null;
    }

    const bySlug = citations.find(
      (c) =>
        c.slug?.toLowerCase() === lower || c.id.toLowerCase() === lower,
    );
    if (bySlug) {
      return {
        href: `#ref-${bySlug.id}`,
        text: `[${bySlug.index}]`,
        title: `Reference ${bySlug.index}: ${bySlug.label}`,
        external: false,
      };
    }

    return null;
  }

  return (tree) => {
    function walk(node: HastRoot | Element, insideSkipped: boolean): void {
      const children = node.children;
      if (!Array.isArray(children) || children.length === 0) return;

      const nextChildren: ElementContent[] = [];

      for (const child of children) {
        if (child.type === "element") {
          const skip =
            insideSkipped ||
            SKIP_AUTOLINK_ANCESTORS.has(child.tagName.toLowerCase());
          walk(child, skip);
          nextChildren.push(child);
          continue;
        }

        if (insideSkipped || child.type !== "text" || !child.value) {
          nextChildren.push(child as ElementContent);
          continue;
        }

        const text = (child as HastText).value;
        INLINE_CITATION_REGEX.lastIndex = 0;
        let lastOffset = 0;
        let mutated = false;
        const fragments: ElementContent[] = [];

        for (const match of text.matchAll(INLINE_CITATION_REGEX)) {
          const markerId = match[1];
          const matchIndex = match.index;
          if (!markerId || typeof matchIndex !== "number") continue;

          const resolved = resolveTarget(markerId);
          if (!resolved) continue;

          if (matchIndex > lastOffset) {
            fragments.push({
              type: "text",
              value: text.slice(lastOffset, matchIndex),
            });
          }

          mutated = true;
          fragments.push({
            type: "element",
            tagName: "sup",
            properties: { className: ["ml-0.5 font-mono text-[11px]"] },
            children: [
              {
                type: "element",
                tagName: "a",
                properties: {
                  href: resolved.href,
                  title: resolved.title,
                  "data-citation-link": markerId,
                  ...(resolved.external
                    ? { target: "_blank", rel: ["noopener", "noreferrer"] }
                    : {}),
                  className: [
                    "text-primary no-underline hover:text-primary-hover hover:underline underline-offset-2",
                  ],
                },
                children: [{ type: "text", value: resolved.text }],
              },
            ],
          });

          lastOffset = matchIndex + match[0].length;
        }

        if (!mutated) {
          nextChildren.push(child);
        } else {
          if (lastOffset < text.length) {
            fragments.push({
              type: "text",
              value: text.slice(lastOffset),
            });
          }
          nextChildren.push(...fragments);
        }
      }

      node.children = nextChildren;
    }

    walk(tree, false);
  };
};

export interface AutoLinkPluginOptions {
  entries?: readonly AutoLinkEntry[];
  currentEntity?: {
    type: "peptide" | "glossary";
    slug: string;
  };
}

const SKIP_AUTOLINK_ANCESTORS = new Set([
  "a",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "code",
  "pre",
  "kbd",
  "samp",
  "script",
  "style",
  "button",
  "mpg-calculator",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface PhraseTarget {
  phraseLower: string;
  phrase: string;
  entityKey: string;
  entry: AutoLinkEntry;
}

/**
 * Rehype plugin that auto-links the FIRST mention of each peptide name/alias
 * and glossary term/aka in body prose, skipping headings, links, code, and
 * self-references to the current page's own entity.
 */
export const rehypeAutoLinkEntities: Plugin<[AutoLinkPluginOptions?], HastRoot> = (
  options = {},
) => {
  const entries = options.entries ?? [];
  const currentKey = options.currentEntity
    ? `${options.currentEntity.type}:${options.currentEntity.slug}`
    : null;

  const phraseMap = new Map<string, PhraseTarget>();
  for (const entry of entries) {
    const entityKey = `${entry.type}:${entry.slug}`;
    if (entityKey === currentKey) continue;

    for (const phrase of entry.phrases) {
      const trimmed = phrase.trim();
      if (trimmed.length < 2) continue;
      const phraseLower = trimmed.toLowerCase();
      // Keep the first (or peptide-preferred) mapping for identical phrases.
      const existing = phraseMap.get(phraseLower);
      if (!existing || (existing.entry.type === "glossary" && entry.type === "peptide")) {
        phraseMap.set(phraseLower, {
          phraseLower,
          phrase: trimmed,
          entityKey,
          entry,
        });
      }
    }
  }

  const targets = Array.from(phraseMap.values()).sort(
    (a, b) => b.phrase.length - a.phrase.length,
  );

  if (targets.length === 0) {
    return () => {};
  }

  const pattern = new RegExp(
    `(?<![A-Za-z0-9])(${targets.map((t) => escapeRegExp(t.phrase)).join("|")})(?![A-Za-z0-9])`,
    "gi",
  );

  return (tree) => {
    const linkedEntities = new Set<string>();

    function walk(node: HastRoot | Element, insideSkipped: boolean): void {
      const children = node.children;
      if (!Array.isArray(children) || children.length === 0) return;

      const nextChildren: ElementContent[] = [];

      for (const child of children) {
        if (child.type === "element") {
          const skip =
            insideSkipped ||
            SKIP_AUTOLINK_ANCESTORS.has(child.tagName.toLowerCase());
          walk(child, skip);
          nextChildren.push(child);
          continue;
        }

        if (insideSkipped || child.type !== "text" || !child.value) {
          nextChildren.push(child as ElementContent);
          continue;
        }

        const text = (child as HastText).value;
        pattern.lastIndex = 0;

        let lastOffset = 0;
        let mutated = false;
        const fragments: ElementContent[] = [];

        for (const match of text.matchAll(pattern)) {
          const matchedText = match[0];
          const matchIndex = match.index;
          if (typeof matchIndex !== "number") continue;

          const target = phraseMap.get(matchedText.toLowerCase());
          if (!target) continue;
          if (linkedEntities.has(target.entityKey)) continue;

          if (matchIndex > lastOffset) {
            fragments.push({
              type: "text",
              value: text.slice(lastOffset, matchIndex),
            });
          }

          linkedEntities.add(target.entityKey);
          mutated = true;

          fragments.push({
            type: "element",
            tagName: "a",
            properties: {
              href: target.entry.href,
              "data-autolink": target.entry.type,
              "data-autolink-slug": target.entry.slug,
              title:
                target.entry.type === "glossary"
                  ? `Glossary: ${target.entry.label}`
                  : `Peptide profile: ${target.entry.label}`,
            },
            children: [{ type: "text", value: matchedText }],
          });

          lastOffset = matchIndex + matchedText.length;
        }

        if (!mutated) {
          nextChildren.push(child);
        } else {
          if (lastOffset < text.length) {
            fragments.push({
              type: "text",
              value: text.slice(lastOffset),
            });
          }
          nextChildren.push(...fragments);
        }
      }

      node.children = nextChildren;
    }

    walk(tree, false);
  };
};
