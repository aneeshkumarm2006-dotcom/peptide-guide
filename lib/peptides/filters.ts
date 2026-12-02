import type { PeptideSummaryDTO } from "@/lib/data/types";
import type { EvidenceGrade, LegalStatus } from "@/lib/schemas/index";

export interface PeptideFilterState {
  category: string;
  evidenceGrade: EvidenceGrade | "all";
  legalStatus: LegalStatus | "all";
  query: string;
}

export const DEFAULT_PEPTIDE_FILTERS: PeptideFilterState = {
  category: "all",
  evidenceGrade: "all",
  legalStatus: "all",
  query: "",
};

export const ALPHABET_LETTERS = [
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

export interface PeptideLetterGroup {
  letter: string;
  items: PeptideSummaryDTO[];
}

export function extractPeptideCategories(
  peptides: readonly PeptideSummaryDTO[],
): string[] {
  const unique = new Set<string>();
  for (const peptide of peptides) {
    const trimmed = peptide.category.trim();
    if (trimmed) unique.add(trimmed);
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

export function filterPeptides(
  peptides: readonly PeptideSummaryDTO[],
  filters: PeptideFilterState,
): PeptideSummaryDTO[] {
  const normalizedQuery = filters.query.trim().toLowerCase();

  return peptides.filter((peptide) => {
    if (filters.category !== "all" && peptide.category !== filters.category) {
      return false;
    }
    if (
      filters.evidenceGrade !== "all" &&
      peptide.evidenceGrade !== filters.evidenceGrade
    ) {
      return false;
    }
    if (
      filters.legalStatus !== "all" &&
      peptide.legalStatus !== filters.legalStatus
    ) {
      return false;
    }
    if (normalizedQuery) {
      const haystacks = [
        peptide.name,
        peptide.category,
        peptide.summary,
        peptide.chemicalClass ?? "",
        ...peptide.aliases,
      ];
      const matched = haystacks.some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      );
      if (!matched) return false;
    }
    return true;
  });
}

export function getIndexLetter(name: string): string {
  const first = name.trim().charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : "#";
}

export function groupPeptidesAlphabetically(
  peptides: readonly PeptideSummaryDTO[],
): PeptideLetterGroup[] {
  const sorted = [...peptides].sort((a, b) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );
  const groups = new Map<string, PeptideSummaryDTO[]>();

  for (const peptide of sorted) {
    const letter = getIndexLetter(peptide.name);
    const list = groups.get(letter);
    if (list) {
      list.push(peptide);
    } else {
      groups.set(letter, [peptide]);
    }
  }

  return Array.from(groups.entries())
    .sort(([a], [b]) => {
      if (a === "#") return 1;
      if (b === "#") return -1;
      return a.localeCompare(b);
    })
    .map(([letter, items]) => ({ letter, items }));
}

export function hasActivePeptideFilters(filters: PeptideFilterState): boolean {
  return (
    filters.category !== "all" ||
    filters.evidenceGrade !== "all" ||
    filters.legalStatus !== "all" ||
    filters.query.trim().length > 0
  );
}
