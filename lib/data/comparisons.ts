import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { ComparisonModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import {
  serializeComparisonDetail,
  serializeComparisonSummary,
} from "@/lib/data/serializers";
import type {
  ComparisonDetailDTO,
  ComparisonSummaryDTO,
} from "@/lib/data/types";

export async function getPublishedComparisons(
  limit?: number,
): Promise<ComparisonSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.comparisons, CACHE_TAGS.peptides);

  await connectToDatabase();
  let query = ComparisonModel.find({ status: "published" })
    .populate({ path: "peptideA", match: { status: "published" } })
    .populate({ path: "peptideB", match: { status: "published" } })
    .sort({ updatedAt: -1, title: 1 });

  if (typeof limit === "number" && limit > 0) {
    query = query.limit(limit);
  }

  const docs = await query.lean();
  return docs
    .map(serializeComparisonSummary)
    .filter((item): item is ComparisonSummaryDTO => item !== null);
}

export async function getPublishedComparisonSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.comparisons);

  await connectToDatabase();
  const docs = await ComparisonModel.find({ status: "published" })
    .select({ slug: 1, _id: 0 })
    .sort({ slug: 1 })
    .lean();

  return docs.map((doc) => doc.slug);
}

export async function getComparisonsForPeptide(
  peptideId: string,
): Promise<ComparisonSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.comparisons, CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await ComparisonModel.find({
    status: "published",
    $or: [{ peptideA: peptideId }, { peptideB: peptideId }],
  })
    .populate({ path: "peptideA", match: { status: "published" } })
    .populate({ path: "peptideB", match: { status: "published" } })
    .sort({ updatedAt: -1, title: 1 })
    .lean();

  return docs
    .map(serializeComparisonSummary)
    .filter((item): item is ComparisonSummaryDTO => item !== null);
}

export async function getComparisonBySlug(
  slug: string,
): Promise<ComparisonDetailDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(
    CACHE_TAGS.comparisons,
    CACHE_TAGS.comparison(slug),
    CACHE_TAGS.peptides,
  );

  await connectToDatabase();
  const doc = await ComparisonModel.findOne({ slug, status: "published" })
    .populate({ path: "peptideA", match: { status: "published" } })
    .populate({ path: "peptideB", match: { status: "published" } })
    .populate({
      path: "relatedComparisons",
      match: { status: "published" },
      select: "title slug status",
    })
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .lean();

  if (!doc) return null;
  return serializeComparisonDetail(doc);
}
