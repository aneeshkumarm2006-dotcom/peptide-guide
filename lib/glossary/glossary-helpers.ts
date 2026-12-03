import type { TocItem } from "@/components/site/sticky-toc";
import { sortPeptidesApprovedFirst } from "@/lib/data/formatters";
import type {
  GlossaryTermDetailDTO,
  GlossaryTermSummaryDTO,
  PeptideSummaryDTO,
} from "@/lib/data/types";
import { extractMarkdownToc } from "@/lib/markdown/index";

export const GLOSSARY_ALPHABET = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
] as const;

export interface GlossaryLetterGroup {
  letter: string;
  anchorId: string;
  terms: GlossaryTermSummaryDTO[];
}

export interface GlossaryIndexLayout {
  letters: readonly string[];
  activeLetters: ReadonlySet<string>;
  groups: GlossaryLetterGroup[];
}

function getBucketLetter(term: string): string {
  const first = term.trim().charAt(0).toUpperCase();
  if (first >= "A" && first <= "Z") {
    return first;
  }
  return "#";
}

/**
 * Groups published glossary terms into A–Z jump-link buckets (with `#` first
 * only if any term starts with a digit, such as "503A pharmacy").
 */
export function groupGlossaryTermsByLetter(
  terms: readonly GlossaryTermSummaryDTO[],
): GlossaryIndexLayout {
  const sorted = [...terms].sort((a, b) =>
    a.term.localeCompare(b.term, "en", { sensitivity: "base" }),
  );

  const buckets = new Map<string, GlossaryTermSummaryDTO[]>();
  for (const item of sorted) {
    const bucket = getBucketLetter(item.term);
    const list = buckets.get(bucket);
    if (list) list.push(item);
    else buckets.set(bucket, [item]);
  }

  const hasNumeric = buckets.has("#");
  const letters = hasNumeric
    ? (["#", ...GLOSSARY_ALPHABET] as const)
    : GLOSSARY_ALPHABET;

  const activeLetters = new Set<string>(buckets.keys());
  const groups: GlossaryLetterGroup[] = [];

  for (const letter of letters) {
    const groupTerms = buckets.get(letter);
    if (!groupTerms || groupTerms.length === 0) continue;
    groups.push({
      letter,
      anchorId: letter === "#" ? "letter-num" : `letter-${letter.toLowerCase()}`,
      terms: groupTerms,
    });
  }

  return { letters, activeLetters, groups };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface PeptideMentionCandidate {
  summary: PeptideSummaryDTO;
  searchableText: string;
}

/**
 * Matches published peptides whose clinical fields or body text mention a
 * glossary term or any of its aliases (`aka`), using whole-word boundaries
 * and returning matches ordered approved-first.
 */
export function findPeptidesMentioningTerm(
  term: { term: string; aka: readonly string[] },
  candidates: readonly PeptideMentionCandidate[],
): PeptideSummaryDTO[] {
  const phrases = [term.term, ...term.aka]
    .map((p) => p.trim())
    .filter((p) => p.length >= 2)
    .sort((a, b) => b.length - a.length);

  if (phrases.length === 0) {
    return [];
  }

  const pattern = new RegExp(
    `(?<![A-Za-z0-9])(?:${phrases.map(escapeRegExp).join("|")})(?![A-Za-z0-9])`,
    "i",
  );

  const matched: PeptideSummaryDTO[] = [];
  for (const candidate of candidates) {
    if (pattern.test(candidate.searchableText)) {
      matched.push(candidate.summary);
    }
  }

  return sortPeptidesApprovedFirst(matched);
}

export function buildGlossaryToc(
  term: GlossaryTermDetailDTO,
  options: {
    mentioningPeptidesCount: number;
  },
): TocItem[] {
  const toc: TocItem[] = [{ id: "definition", label: "Definition" }];

  if (term.workedExample?.trim()) {
    toc.push({ id: "worked-example", label: "Worked example" });
  }

  for (const heading of extractMarkdownToc(term.body, 2)) {
    if (!toc.some((item) => item.id === heading.id)) {
      toc.push(heading);
    }
  }

  if (term.related.length > 0) {
    toc.push({ id: "related-terms", label: "Related terms" });
  }

  if (options.mentioningPeptidesCount > 0) {
    toc.push({ id: "mentioned-in-peptides", label: "Peptides that mention it" });
  }

  if (term.faqs.length > 0) {
    toc.push({ id: "faq", label: "FAQ" });
  }

  return toc;
}
