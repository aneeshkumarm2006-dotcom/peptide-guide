import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { PeptideModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { sortPeptidesApprovedFirst } from "@/lib/data/formatters";
import type {
  HalfLifeToolEntryDTO,
  ShelfLifeToolEntryDTO,
} from "@/lib/data/types";

/**
 * Peptides with a cited half-life. The half-life tool lists only these: a
 * peptide with no number and source behind it never appears as an option.
 */
export async function getHalfLifeToolEntries(): Promise<HalfLifeToolEntryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find({
    status: "published",
    halfLifeData: { $ne: null },
  })
    .select({ slug: 1, name: 1, legalStatus: 1, halfLife: 1, halfLifeData: 1 })
    .sort({ name: 1 })
    .lean();

  const entries: HalfLifeToolEntryDTO[] = [];
  for (const doc of docs) {
    const data = doc.halfLifeData;
    if (!data) continue;
    entries.push({
      slug: doc.slug,
      name: doc.name,
      legalStatus: doc.legalStatus,
      halfLifeText: doc.halfLife,
      data: {
        hours: data.hours,
        citation: data.citation,
        sourceUrl: data.sourceUrl,
        pmid: data.pmid,
        doi: data.doi,
        notes: data.notes,
      },
    });
  }
  return sortPeptidesApprovedFirst(entries);
}

/** Peptides with at least one cited storage limit after mixing. */
export async function getShelfLifeToolEntries(): Promise<
  ShelfLifeToolEntryDTO[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find({
    status: "published",
    "mixedShelfLife.0": { $exists: true },
  })
    .select({ slug: 1, name: 1, legalStatus: 1, mixedShelfLife: 1 })
    .sort({ name: 1 })
    .lean();

  const entries: ShelfLifeToolEntryDTO[] = docs.map((doc) => ({
    slug: doc.slug,
    name: doc.name,
    legalStatus: doc.legalStatus,
    limits: (doc.mixedShelfLife ?? []).map((item) => ({
      condition: item.condition,
      days: item.days,
      citation: item.citation,
      sourceUrl: item.sourceUrl,
      pmid: item.pmid,
      doi: item.doi,
      notes: item.notes,
    })),
  }));
  return sortPeptidesApprovedFirst(entries);
}
