import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { PeptideModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { getPeptideBySlug } from "@/lib/data/peptides";
import { toDateOnlyString } from "@/lib/data/formatters";
import type {
  CostExplainerSummaryDTO,
  PeptideDetailDTO,
} from "@/lib/data/types";
import { hasCostExplainer } from "@/lib/peptides/cost";

/**
 * Peptides with a published cost explainer: published, with cost copy, at least
 * one price range and a checked date.
 */
const COST_EXPLAINER_FILTER = {
  status: "published",
  costNotes: { $exists: true, $nin: ["", null] },
  "priceRanges.0": { $exists: true },
  priceCheckedDate: { $ne: null },
} as const;

export async function getCostExplainers(): Promise<CostExplainerSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find(COST_EXPLAINER_FILTER)
    .select({
      slug: 1,
      name: 1,
      category: 1,
      legalStatus: 1,
      priceCheckedDate: 1,
      costNotes: 1,
    })
    .sort({ name: 1 })
    .lean();

  return docs
    .filter((doc) => Boolean(doc.costNotes?.trim()))
    .map((doc) => ({
      slug: doc.slug,
      name: doc.name,
      category: doc.category,
      legalStatus: doc.legalStatus,
      priceCheckedDate: toDateOnlyString(doc.priceCheckedDate),
    }));
}

export async function getCostExplainerSlugs(): Promise<string[]> {
  const explainers = await getCostExplainers();
  return explainers.map((item) => item.slug);
}

/** The peptide behind a cost page, or null when the page isn't published. */
export async function getCostExplainerBySlug(
  slug: string,
): Promise<PeptideDetailDTO | null> {
  const peptide = await getPeptideBySlug(slug);
  return peptide && hasCostExplainer(peptide) ? peptide : null;
}
