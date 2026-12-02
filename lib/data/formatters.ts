import {
  EVIDENCE_GRADES,
  LEGAL_STATUSES,
  LEGAL_STATUS_PRIORITY,
  type EvidenceGrade,
  type LegalStatus,
} from "@/lib/schemas/index";
import type { SiteStatsDTO } from "@/lib/data/types";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function toIsoString(
  value: Date | string | null | undefined,
): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function toDateOnlyString(
  value: Date | string | null | undefined,
): string | null {
  const iso = toIsoString(value);
  return iso ? iso.slice(0, 10) : null;
}

/**
 * Deterministic UTC date formatter ("1 Dec 2026") so SSR and client hydration
 * never diverge across locales or timezones.
 */
export function formatDisplayDate(
  value: Date | string | null | undefined,
): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const day = date.getUTCDate();
  const month = MONTHS_SHORT[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function formatUpdatedLabel(
  value: Date | string | null | undefined,
): string | null {
  const formatted = formatDisplayDate(value);
  return formatted ? `Updated ${formatted}` : null;
}

export function formatCheckedLabel(
  value: Date | string | null | undefined,
): string | null {
  const formatted = formatDisplayDate(value);
  return formatted ? `Checked ${formatted}` : null;
}

/**
 * Enforces PRD §7/§9 ordering: approved medicines are always listed before
 * compoundable, research-only, and restricted compounds, while preserving
 * relative editorial order within each status tier.
 */
export function sortPeptidesApprovedFirst<
  T extends { legalStatus: LegalStatus },
>(items: readonly T[]): T[] {
  return [...items].sort(
    (a, b) =>
      LEGAL_STATUS_PRIORITY[a.legalStatus] -
      LEGAL_STATUS_PRIORITY[b.legalStatus],
  );
}

/** Strips Markdown directives/formatting tokens and counts real prose words. */
export function countWords(markdown: string): number {
  const cleaned = markdown
    .replace(/\{\{[^}]+\}\}/g, " ")
    .replace(/^:::.*$/gm, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, " ")
    .replace(/[#*_~>|]/g, " ")
    .trim();

  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingTimeMinutes(markdown: string): number {
  const words = countWords(markdown);
  return Math.max(1, Math.ceil(words / 220));
}

export interface StatsComputationInput {
  peptides: ReadonlyArray<{
    id: string;
    legalStatus: LegalStatus;
    evidenceGrade: EvidenceGrade;
    updatedAt: Date | string;
  }>;
  goals: ReadonlyArray<{
    slug: string;
    publishedPeptideIds: readonly string[];
    updatedAt: Date | string;
  }>;
  regulatoryEntries: ReadonlyArray<{
    legalStatus: LegalStatus;
    checkedDate: Date | string;
    updatedAt: Date | string;
  }>;
  glossaryCount: number;
  guideCount: number;
  newsCount: number;
  comparisonCount: number;
  extraUpdatedDates?: ReadonlyArray<Date | string | null | undefined>;
}

/**
 * Pure computation helper for site-wide counts and freshness labels.
 * All numbers shown in copy come from here instead of hard-coded literals.
 */
export function computeSiteStatsFromRecords(
  input: StatsComputationInput,
): SiteStatsDTO {
  const legalStatusCounts = Object.fromEntries(
    LEGAL_STATUSES.map((status) => [status, 0]),
  ) as Record<LegalStatus, number>;

  const evidenceGradeCounts = Object.fromEntries(
    EVIDENCE_GRADES.map((grade) => [grade, 0]),
  ) as Record<EvidenceGrade, number>;

  // Prefer published regulatoryEntries for legal-status counts when present;
  // fall back to published peptides if regulatory entries haven't been created yet.
  const statusSource =
    input.regulatoryEntries.length > 0
      ? input.regulatoryEntries
      : input.peptides;

  for (const entry of statusSource) {
    legalStatusCounts[entry.legalStatus] += 1;
  }

  const publishedPeptideIdSet = new Set(input.peptides.map((p) => p.id));

  for (const peptide of input.peptides) {
    evidenceGradeCounts[peptide.evidenceGrade] += 1;
  }

  const peptideCountsByGoal: Record<string, number> = {};
  for (const goal of input.goals) {
    const uniquePublished = new Set(
      goal.publishedPeptideIds.filter((id) => publishedPeptideIdSet.has(id)),
    );
    peptideCountsByGoal[goal.slug] = uniquePublished.size;
  }

  let latestCheckedMs: number | null = null;
  for (const entry of input.regulatoryEntries) {
    const ms = new Date(entry.checkedDate).getTime();
    if (!Number.isNaN(ms) && (latestCheckedMs === null || ms > latestCheckedMs)) {
      latestCheckedMs = ms;
    }
  }

  const allUpdatedCandidates: Array<Date | string | null | undefined> = [
    ...input.peptides.map((p) => p.updatedAt),
    ...input.goals.map((g) => g.updatedAt),
    ...input.regulatoryEntries.map((r) => r.updatedAt),
    ...(input.extraUpdatedDates ?? []),
  ];

  let latestUpdatedMs: number | null = null;
  for (const candidate of allUpdatedCandidates) {
    if (!candidate) continue;
    const ms = new Date(candidate).getTime();
    if (!Number.isNaN(ms) && (latestUpdatedMs === null || ms > latestUpdatedMs)) {
      latestUpdatedMs = ms;
    }
  }

  return {
    totalPeptides: input.peptides.length,
    totalGoals: input.goals.length,
    totalGlossaryTerms: input.glossaryCount,
    totalGuides: input.guideCount,
    totalNews: input.newsCount,
    totalComparisons: input.comparisonCount,
    legalStatusCounts,
    evidenceGradeCounts,
    peptideCountsByGoal,
    latestRegulatoryCheckedDate:
      latestCheckedMs !== null ? new Date(latestCheckedMs).toISOString() : null,
    latestUpdatedAt:
      latestUpdatedMs !== null ? new Date(latestUpdatedMs).toISOString() : null,
  };
}
