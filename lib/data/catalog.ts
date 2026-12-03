import { serializeReconstitutionState, toQueryString } from "@/lib/calc";
import { getGoalMemberships } from "@/lib/data/goals";
import {
  getPeptideCalculatorPresets,
  getPublishedPeptides,
} from "@/lib/data/peptides";
import type {
  PeptideCalculatorPresetDTO,
  PeptideSummaryDTO,
} from "@/lib/data/types";
import {
  isOralRoute,
  shortRouteLabel,
  type CatalogCategoryRef,
  type CatalogItem,
} from "@/lib/peptides/catalog";

function calculatorHref(preset: PeptideCalculatorPresetDTO): string {
  return `/tools/reconstitution-calculator?${toQueryString({
    peptide: preset.slug,
    ...serializeReconstitutionState({
      vial: preset.vialMg,
      vialUnit: "mg",
      water: preset.waterMl,
      dose: preset.targetDoseMcg,
      doseUnit: "mcg",
      syringe: preset.syringeType,
    }),
  })}`;
}

export function toCatalogItem(
  peptide: PeptideSummaryDTO,
  categories: CatalogCategoryRef[],
  preset: PeptideCalculatorPresetDTO | undefined,
): CatalogItem {
  return {
    id: peptide.id,
    name: peptide.name,
    slug: peptide.slug,
    aliases: peptide.aliases,
    peptideClass: peptide.category,
    isPeptide: peptide.isPeptide,
    summary: peptide.summary,
    evidenceGrade: peptide.evidenceGrade,
    legalStatus: peptide.legalStatus,
    route: shortRouteLabel(peptide.routes[0]),
    oral: isOralRoute(peptide.routes[0]),
    popularRank: peptide.popularRank,
    categories,
    calculatorHref: preset ? calculatorHref(preset) : null,
  };
}

export interface CatalogData {
  items: CatalogItem[];
  /** Published categories in display order, with how many published peptides each lists. */
  categories: Array<CatalogCategoryRef & { count: number }>;
}

/**
 * Every published peptide shaped for the browser, plus the category list.
 * The three sources are cached and tagged on their own, so this needs no cache.
 */
export async function getCatalogData(): Promise<CatalogData> {
  const [peptides, memberships, presets] = await Promise.all([
    getPublishedPeptides(),
    getGoalMemberships(),
    getPeptideCalculatorPresets(),
  ]);

  const presetBySlug = new Map(presets.map((p) => [p.slug, p]));
  const publishedIds = new Set(peptides.map((p) => p.id));
  const categoriesById = new Map<string, CatalogCategoryRef[]>();

  const categories = memberships.map((goal) => {
    let count = 0;
    for (const id of goal.peptideIds) {
      if (!publishedIds.has(id)) continue;
      count += 1;
      const list = categoriesById.get(id) ?? [];
      if (!list.some((c) => c.slug === goal.slug)) {
        list.push({ slug: goal.slug, name: goal.name });
      }
      categoriesById.set(id, list);
    }
    return { slug: goal.slug, name: goal.name, count };
  });

  const items = peptides.map((peptide) =>
    toCatalogItem(
      peptide,
      categoriesById.get(peptide.id) ?? [],
      presetBySlug.get(peptide.slug),
    ),
  );

  return { items, categories };
}
