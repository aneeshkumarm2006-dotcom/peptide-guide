import type { ReferenceItem } from "@/components/site/references-list";
import type { TocItem } from "@/components/site/sticky-toc";
import { sortPeptidesApprovedFirst } from "@/lib/data/formatters";
import type {
  GoalDetailDTO,
  GoalPeptideRowDTO,
  StudyDTO,
} from "@/lib/data/types";
import { extractMarkdownToc } from "@/lib/markdown/index";
import type { MarkdownCitationTarget } from "@/lib/markdown/plugins";
import { formatUsdRange } from "@/lib/peptides/profile-sections";
import type { LegalStatus, PriceRange } from "@/lib/schemas/index";

export interface GoalStatusBreakdown {
  total: number;
  approved: number;
  compoundable: number;
  researchOnly: number;
  restricted: number;
}

/**
 * Enforces PRD §7/§9 goal-table ordering: approved medicines are always listed
 * before compoundable, research-only, and restricted compounds, preserving
 * relative editorial order within each status tier.
 */
export function orderGoalPeptides<T extends { legalStatus: LegalStatus }>(
  peptides: readonly T[],
): T[] {
  return sortPeptidesApprovedFirst(peptides);
}

/** Computes live compound totals per D7 status tier for a goal hub. */
export function computeGoalStatusBreakdown(
  peptides: ReadonlyArray<{ legalStatus: LegalStatus }>,
): GoalStatusBreakdown {
  let approved = 0;
  let compoundable = 0;
  let researchOnly = 0;
  let restricted = 0;

  for (const peptide of peptides) {
    if (peptide.legalStatus === "approved") approved += 1;
    else if (peptide.legalStatus === "compoundable") compoundable += 1;
    else if (peptide.legalStatus === "research-only") researchOnly += 1;
    else if (peptide.legalStatus === "restricted") restricted += 1;
  }

  return {
    total: peptides.length,
    approved,
    compoundable,
    researchOnly,
    restricted,
  };
}

/**
 * Formats a peptide's neutral price ranges for compact table display without
 * naming sellers, clinics, or pharmacies.
 */
export function formatPeptideCostSummary(
  priceRanges: readonly PriceRange[],
): string {
  if (priceRanges.length === 0) {
    return "Not listed";
  }

  const primary = priceRanges[0]!;
  return `${formatUsdRange(primary.lowUsd, primary.highUsd)} ${primary.unit}`;
}

/** Collects deduplicated studies across all compounds linked to a goal hub. */
export function collectGoalStudies(
  peptides: readonly GoalPeptideRowDTO[],
): StudyDTO[] {
  const bySlug = new Map<string, StudyDTO>();
  for (const peptide of peptides) {
    for (const study of peptide.studies) {
      if (!bySlug.has(study.slug)) {
        bySlug.set(study.slug, study);
      }
    }
  }
  return Array.from(bySlug.values()).sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return a.title.localeCompare(b.title);
  });
}

export function buildGoalReferences(
  peptides: readonly GoalPeptideRowDTO[],
): ReferenceItem[] {
  return collectGoalStudies(peptides).map((study) => ({
    id: study.slug,
    authors: study.authors ?? study.shortName ?? "Primary study",
    title: study.title,
    source: study.journal ?? "Peer-reviewed publication",
    year: study.year,
    pmid: study.pmid ?? undefined,
    doi: study.doi ?? undefined,
    url: study.url,
  }));
}

export function buildGoalCitationTargets(
  peptides: readonly GoalPeptideRowDTO[],
  references: readonly ReferenceItem[],
): MarkdownCitationTarget[] {
  const indexById = new Map<string, number>();
  references.forEach((ref, idx) => {
    indexById.set(ref.id, idx + 1);
  });

  const targets: MarkdownCitationTarget[] = [];
  for (const study of collectGoalStudies(peptides)) {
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

export function buildGoalToc(
  goal: GoalDetailDTO,
  options: {
    hasRelated: boolean;
    referencesCount: number;
  },
): TocItem[] {
  const toc: TocItem[] = [];

  if (goal.peptides.length > 0) {
    toc.push({ id: "compared-compounds", label: "Compared compounds" });
  }

  for (const heading of extractMarkdownToc(goal.body, 2)) {
    if (!toc.some((item) => item.id === heading.id)) {
      toc.push(heading);
    }
  }

  if (options.hasRelated) {
    toc.push({ id: "related-links", label: "Related links & tools" });
  }

  if (goal.faqs.length > 0) {
    toc.push({ id: "faq", label: "FAQ" });
  }

  if (options.referencesCount > 0) {
    toc.push({ id: "references", label: "References" });
  }

  return toc;
}
