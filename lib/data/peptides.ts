import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { PeptideModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import {
  serializePeptideDetail,
  serializePeptideSummary,
} from "@/lib/data/serializers";
import { sortPeptidesApprovedFirst } from "@/lib/data/formatters";
import type {
  PeptideCalculatorPresetDTO,
  PeptideDetailDTO,
  PeptideSummaryDTO,
} from "@/lib/data/types";

export async function getPublishedPeptides(): Promise<PeptideSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find({ status: "published" })
    .sort({ name: 1 })
    .lean();

  return docs.map(serializePeptideSummary);
}

export async function getPopularPeptides(
  limit = 8,
): Promise<PeptideSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find({ status: "published" })
    .sort({ popularRank: 1, name: 1 })
    .lean();

  const ranked = docs.filter((doc) => doc.popularRank !== null);
  const unranked = docs.filter((doc) => doc.popularRank === null);
  const combined = [...ranked, ...sortPeptidesApprovedFirst(unranked)];

  return combined.slice(0, limit).map(serializePeptideSummary);
}

export async function getPublishedPeptideSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find({ status: "published" })
    .select({ slug: 1, _id: 0 })
    .sort({ slug: 1 })
    .lean();

  return docs.map((doc) => doc.slug);
}

export async function getPeptideBySlug(
  slug: string,
): Promise<PeptideDetailDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides, CACHE_TAGS.peptide(slug));

  await connectToDatabase();
  const doc = await PeptideModel.findOne({ slug, status: "published" })
    .populate({
      path: "regulatoryEntry",
      match: { status: "published" },
    })
    .populate({
      path: "goals",
      match: { status: "published" },
      select: "name slug status",
    })
    .populate({
      path: "relatedPeptides",
      match: { status: "published" },
    })
    .populate({ path: "studies" })
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .lean();

  if (!doc) return null;
  return serializePeptideDetail(doc);
}

export async function getPeptideCalculatorPresets(): Promise<
  PeptideCalculatorPresetDTO[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find({
    status: "published",
    reconstitutionPreset: { $ne: null },
  })
    .select({
      slug: 1,
      name: 1,
      category: 1,
      legalStatus: 1,
      reconstitutionPreset: 1,
      popularRank: 1,
    })
    .sort({ popularRank: 1, name: 1 })
    .lean();

  const sorted = sortPeptidesApprovedFirst(docs);
  const presets: PeptideCalculatorPresetDTO[] = [];

  for (const doc of sorted) {
    if (!doc.reconstitutionPreset) continue;
    presets.push({
      slug: doc.slug,
      name: doc.name,
      category: doc.category,
      legalStatus: doc.legalStatus,
      vialMg: doc.reconstitutionPreset.vialMg,
      waterMl: doc.reconstitutionPreset.waterMl,
      targetDoseMcg: doc.reconstitutionPreset.targetDoseMcg,
      syringeType: doc.reconstitutionPreset.syringeType,
      notes: doc.reconstitutionPreset.notes,
    });
  }

  return presets;
}
