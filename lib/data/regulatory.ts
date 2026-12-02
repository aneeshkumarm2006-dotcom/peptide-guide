import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { RegulatoryEntryModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { serializeRegulatoryEntry } from "@/lib/data/serializers";
import { sortPeptidesApprovedFirst } from "@/lib/data/formatters";
import type {
  RegulatoryChangeLogDTO,
  RegulatoryEntryDTO,
} from "@/lib/data/types";

export interface GlobalRegulatoryChangeItem extends RegulatoryChangeLogDTO {
  peptideSlug: string;
  peptideName: string;
}

export async function getPublishedRegulatoryEntries(): Promise<
  RegulatoryEntryDTO[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.regulatory, CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await RegulatoryEntryModel.find({ status: "published" })
    .populate({
      path: "peptide",
      match: { status: "published" },
      select: "name slug evidenceGrade status",
    })
    .sort({ slug: 1 })
    .lean();

  const serialized = docs
    .filter((doc) => doc.peptide !== null)
    .map((doc) => serializeRegulatoryEntry(doc));

  return sortPeptidesApprovedFirst(serialized);
}

export async function getRegulatoryEntryBySlug(
  slug: string,
): Promise<RegulatoryEntryDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.regulatory, CACHE_TAGS.regulatoryEntry(slug));

  await connectToDatabase();
  const doc = await RegulatoryEntryModel.findOne({ slug, status: "published" })
    .populate({
      path: "peptide",
      match: { status: "published" },
      select: "name slug evidenceGrade status",
    })
    .lean();

  if (!doc || !doc.peptide) return null;
  return serializeRegulatoryEntry(doc);
}

export async function getRegulatoryChangeLog(
  limit = 50,
): Promise<GlobalRegulatoryChangeItem[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.regulatory);

  const entries = await getPublishedRegulatoryEntries();
  const items: GlobalRegulatoryChangeItem[] = [];

  for (const entry of entries) {
    for (const change of entry.changeLog) {
      items.push({
        ...change,
        peptideSlug: entry.peptideSlug,
        peptideName: entry.peptideName,
      });
    }
  }

  return items
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
}
