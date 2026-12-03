import type { InteractionSeverity, LegalStatus } from "@/lib/schemas/common";

/**
 * Interaction checker maths.
 *
 * The checker invents nothing. It reads the cited `interactions` rows stored on
 * each peptide and links two peptides only when one row's `substance` text names
 * the other by its name. Aliases are not used: a generic alias such as "GnRH"
 * or "GLP-1 receptor agonist" would create pair verdicts no source gave. Rows
 * with no citation never reach the checker.
 */

export const MAX_SELECTED = 5;
export const MIN_SELECTED = 2;

export interface CheckerInteraction {
  substance: string;
  severity: InteractionSeverity;
  mechanism: string;
  /** Always non-empty: uncited rows are filtered out before they get here. */
  citation: string;
}

export interface CheckerPeptide {
  slug: string;
  name: string;
  legalStatus: LegalStatus;
  interactions: CheckerInteraction[];
}

export const SEVERITY_RANK: Readonly<Record<InteractionSeverity, number>> = {
  avoid: 0,
  caution: 1,
  monitor: 2,
};

export const SEVERITY_LABEL: Readonly<Record<InteractionSeverity, string>> = {
  avoid: "Avoid",
  caution: "Caution",
  monitor: "Monitor",
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Names a row may use for a peptide: the full name, the part before any bracket,
 * and a single-word bracketed name such as "Bremelanotide" in "PT-141 (Bremelanotide)".
 * Brackets that only mark a variant, like "(DAC)", are not names.
 */
export function mentionTerms(peptide: Pick<CheckerPeptide, "name">): string[] {
  const terms = new Set<string>();
  const name = peptide.name.trim();
  terms.add(name);
  const bracket = name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (bracket) {
    const base = bracket[1]?.trim();
    const inner = bracket[2]?.trim();
    if (base) terms.add(base);
    if (inner && /^[A-Za-z][A-Za-z-]{4,}$/.test(inner)) terms.add(inner);
  }
  return [...terms];
}

function termRegex(term: string): RegExp {
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(term)}(?![A-Za-z0-9])`, "i");
}

const CJC_NO_DAC = /CJC-1295\s*\(?\s*no[\s-]*DAC\s*\)?/gi;
const CJC_DAC = /CJC-1295\s*\(?\s*DAC\s*\)?/gi;

/**
 * Whether `text` names `target`. The two CJC-1295 products share a base name, so
 * "CJC-1295 no DAC" belongs to the no-DAC peptide only, and plain "CJC-1295"
 * names both.
 */
export function textMentions(
  text: string,
  target: Pick<CheckerPeptide, "slug" | "name">,
): boolean {
  if (target.slug === "cjc-1295-no-dac" || target.slug === "cjc-1295-dac") {
    const hasNoDac = new RegExp(CJC_NO_DAC.source, "i").test(text);
    const withoutNoDac = text.replace(CJC_NO_DAC, " ");
    const hasDac = new RegExp(CJC_DAC.source, "i").test(withoutNoDac);
    const withoutBoth = withoutNoDac.replace(CJC_DAC, " ");
    const hasGeneric = termRegex("CJC-1295").test(withoutBoth);
    if (target.slug === "cjc-1295-no-dac") return hasNoDac || hasGeneric;
    return hasDac || hasGeneric;
  }
  return mentionTerms(target).some((term) => termRegex(term).test(text));
}

export interface PairHit {
  /** Slug of the peptide whose own record carries the row. */
  ownerSlug: string;
  interaction: CheckerInteraction;
}

export interface PairResult {
  a: CheckerPeptide;
  b: CheckerPeptide;
  hits: PairHit[];
}

function sortBySeverity<T extends { interaction: CheckerInteraction }>(
  items: T[],
): T[] {
  return [...items].sort(
    (x, y) =>
      SEVERITY_RANK[x.interaction.severity] -
      SEVERITY_RANK[y.interaction.severity],
  );
}

/** Every pair among the selected peptides, each with the cited rows that link them. */
export function checkPairs(selected: readonly CheckerPeptide[]): PairResult[] {
  const results: PairResult[] = [];
  for (let i = 0; i < selected.length; i += 1) {
    for (let j = i + 1; j < selected.length; j += 1) {
      const a = selected[i]!;
      const b = selected[j]!;
      const hits: PairHit[] = [
        ...a.interactions
          .filter((row) => textMentions(row.substance, b))
          .map((interaction) => ({ ownerSlug: a.slug, interaction })),
        ...b.interactions
          .filter((row) => textMentions(row.substance, a))
          .map((interaction) => ({ ownerSlug: b.slug, interaction })),
      ];
      results.push({ a, b, hits: sortBySeverity(hits) });
    }
  }
  return results;
}

/** A peptide's cited rows that no pair result already shows, worst first. */
export function otherEntries(
  peptide: CheckerPeptide,
  pairs: readonly PairResult[],
): CheckerInteraction[] {
  const used = new Set<CheckerInteraction>();
  for (const pair of pairs) {
    for (const hit of pair.hits) used.add(hit.interaction);
  }
  return [...peptide.interactions]
    .filter((row) => !used.has(row))
    .sort((x, y) => SEVERITY_RANK[x.severity] - SEVERITY_RANK[y.severity]);
}

/** PubMed IDs written as "PMID 12345678" inside a citation string. */
export function citationPmids(citation: string): string[] {
  return [...citation.matchAll(/PMID\s*(\d{4,9})/gi)].map((m) => m[1]!);
}
