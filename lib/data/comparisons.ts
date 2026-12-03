import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { ComparisonModel, type ComparisonDocument } from "@/lib/models/index";
import "@/lib/models/index";
import {
  evaluateComparisonPublishability,
  parseComparisonSlug,
  reverseComparisonSlug,
} from "@/lib/compare/comparison-helpers";
import { CACHE_TAGS } from "@/lib/data/tags";
import {
  serializeComparisonDetail,
  serializeComparisonSummary,
} from "@/lib/data/serializers";
import type {
  ComparisonDetailDTO,
  ComparisonSummaryDTO,
} from "@/lib/data/types";

function isDocPublishable(doc: Pick<
  ComparisonDocument,
  "title" | "metaDescription" | "verdictSummary" | "body" | "faqs"
>): boolean {
  return evaluateComparisonPublishability({
    title: doc.title,
    metaDescription: doc.metaDescription,
    verdictSummary: doc.verdictSummary,
    body: doc.body,
    faqs: doc.faqs,
  }).canPublish;
}

export async function getPublishedComparisons(
  limit?: number,
): Promise<ComparisonSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.comparisons, CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await ComparisonModel.find({ status: "published" })
    .populate({ path: "peptideA", match: { status: "published" } })
    .populate({ path: "peptideB", match: { status: "published" } })
    .sort({ updatedAt: -1, title: 1 })
    .lean();

  const valid = docs
    .filter(isDocPublishable)
    .map(serializeComparisonSummary)
    .filter((item): item is ComparisonSummaryDTO => item !== null);

  if (typeof limit === "number" && limit > 0) {
    return valid.slice(0, limit);
  }
  return valid;
}

export async function getPublishedComparisonSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.comparisons, CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await ComparisonModel.find({ status: "published" })
    .select({
      slug: 1,
      title: 1,
      metaDescription: 1,
      verdictSummary: 1,
      body: 1,
      faqs: 1,
      peptideA: 1,
      peptideB: 1,
    })
    .populate({ path: "peptideA", match: { status: "published" }, select: "_id status" })
    .populate({ path: "peptideB", match: { status: "published" }, select: "_id status" })
    .sort({ slug: 1 })
    .lean();

  return docs
    .filter((doc) => doc.peptideA && doc.peptideB && isDocPublishable(doc))
    .map((doc) => doc.slug);
}

export async function getComparisonsForPeptide(
  peptideId: string,
): Promise<ComparisonSummaryDTO[]> {
  return getComparisonsForPeptides([peptideId]);
}

export async function getComparisonsForPeptides(
  peptideIds: readonly string[],
  excludeSlug?: string,
): Promise<ComparisonSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.comparisons, CACHE_TAGS.peptides);

  const uniqueIds = Array.from(new Set(peptideIds.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  await connectToDatabase();
  const docs = await ComparisonModel.find({
    status: "published",
    $or: [{ peptideA: { $in: uniqueIds } }, { peptideB: { $in: uniqueIds } }],
    ...(excludeSlug ? { slug: { $ne: excludeSlug } } : {}),
  })
    .populate({ path: "peptideA", match: { status: "published" } })
    .populate({ path: "peptideB", match: { status: "published" } })
    .sort({ updatedAt: -1, title: 1 })
    .lean();

  return docs
    .filter(isDocPublishable)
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
    CACHE_TAGS.studies,
    CACHE_TAGS.regulatory,
    CACHE_TAGS.goals,
  );

  await connectToDatabase();
  const doc = await ComparisonModel.findOne({ slug, status: "published" })
    .populate({
      path: "peptideA",
      match: { status: "published" },
      populate: [
        { path: "studies" },
        { path: "regulatoryEntry", match: { status: "published" } },
        { path: "goals", match: { status: "published" }, select: "name slug status" },
      ],
    })
    .populate({
      path: "peptideB",
      match: { status: "published" },
      populate: [
        { path: "studies" },
        { path: "regulatoryEntry", match: { status: "published" } },
        { path: "goals", match: { status: "published" }, select: "name slug status" },
      ],
    })
    .populate({
      path: "relatedComparisons",
      match: { status: "published" },
      select: "title slug status",
    })
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .lean();

  if (!doc || !isDocPublishable(doc)) return null;
  return serializeComparisonDetail(doc);
}

/**
 * Given a non-canonical comparison slug (e.g. `tirzepatide-vs-semaglutide`),
 * returns the published canonical slug (`semaglutide-vs-tirzepatide`) if one
 * exists and meets the publishability bar, or null otherwise.
 */
export async function resolveComparisonCanonicalRedirect(
  slug: string,
): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.comparisons, CACHE_TAGS.peptides);

  const normalized = slug.trim().toLowerCase();
  if (!parseComparisonSlug(normalized)) {
    return null;
  }

  const reversed = reverseComparisonSlug(normalized);
  if (!reversed || reversed === normalized) {
    return null;
  }

  await connectToDatabase();
  const doc = await ComparisonModel.findOne({
    slug: reversed,
    status: "published",
  })
    .select({
      slug: 1,
      title: 1,
      metaDescription: 1,
      verdictSummary: 1,
      body: 1,
      faqs: 1,
      peptideA: 1,
      peptideB: 1,
    })
    .populate({ path: "peptideA", match: { status: "published" }, select: "_id status" })
    .populate({ path: "peptideB", match: { status: "published" }, select: "_id status" })
    .lean();

  if (!doc || !doc.peptideA || !doc.peptideB || !isDocPublishable(doc)) {
    return null;
  }

  return doc.slug;
}
