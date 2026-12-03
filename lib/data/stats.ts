import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import {
  ComparisonModel,
  GlossaryTermModel,
  GoalModel,
  PeptideModel,
  PostModel,
  RegulatoryEntryModel,
} from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { evaluateComparisonPublishability } from "@/lib/compare/comparison-helpers";
import { computeSiteStatsFromRecords } from "@/lib/data/formatters";
import type { SiteStatsDTO } from "@/lib/data/types";

/**
 * Computed site-wide counts and freshness dates from published MongoDB documents.
 * Never type peptide counts, status totals, or updated dates into static copy.
 */
export async function getSiteStats(): Promise<SiteStatsDTO> {
  "use cache";
  cacheLife("hours");
  cacheTag(
    CACHE_TAGS.stats,
    CACHE_TAGS.peptides,
    CACHE_TAGS.goals,
    CACHE_TAGS.regulatory,
    CACHE_TAGS.glossary,
    CACHE_TAGS.posts,
    CACHE_TAGS.comparisons,
  );

  await connectToDatabase();

  const [
    peptides,
    goals,
    regulatoryEntries,
    glossaryCount,
    guideCount,
    newsCount,
    publishedComparisons,
    latestPost,
    latestGlossary,
  ] = await Promise.all([
    PeptideModel.find({ status: "published" })
      .select({ _id: 1, legalStatus: 1, evidenceGrade: 1, updatedAt: 1 })
      .lean(),
    GoalModel.find({ status: "published" })
      .select({ slug: 1, peptides: 1, updatedAt: 1 })
      .lean(),
    RegulatoryEntryModel.find({ status: "published" })
      .select({ legalStatus: 1, checkedDate: 1, updatedAt: 1 })
      .lean(),
    GlossaryTermModel.countDocuments({ status: "published" }),
    PostModel.countDocuments({ status: "published", type: "guide" }),
    PostModel.countDocuments({ status: "published", type: "news" }),
    ComparisonModel.find({ status: "published" })
      .select({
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
      .lean(),
    PostModel.findOne({ status: "published" })
      .sort({ updatedAt: -1 })
      .select({ updatedAt: 1 })
      .lean(),
    GlossaryTermModel.findOne({ status: "published" })
      .sort({ updatedAt: -1 })
      .select({ updatedAt: 1 })
      .lean(),
  ]);

  const comparisonCount = publishedComparisons.filter(
    (doc) =>
      Boolean(doc.peptideA) &&
      Boolean(doc.peptideB) &&
      evaluateComparisonPublishability({
        title: doc.title,
        metaDescription: doc.metaDescription,
        verdictSummary: doc.verdictSummary,
        body: doc.body,
        faqs: doc.faqs,
      }).canPublish,
  ).length;

  return computeSiteStatsFromRecords({
    peptides: peptides.map((doc) => ({
      id: doc._id.toHexString(),
      legalStatus: doc.legalStatus,
      evidenceGrade: doc.evidenceGrade,
      updatedAt: doc.updatedAt,
    })),
    goals: goals.map((doc) => ({
      slug: doc.slug,
      publishedPeptideIds: (doc.peptides ?? []).map((id) => id.toHexString()),
      updatedAt: doc.updatedAt,
    })),
    regulatoryEntries: regulatoryEntries.map((doc) => ({
      legalStatus: doc.legalStatus,
      checkedDate: doc.checkedDate,
      updatedAt: doc.updatedAt,
    })),
    glossaryCount,
    guideCount,
    newsCount,
    comparisonCount,
    extraUpdatedDates: [latestPost?.updatedAt, latestGlossary?.updatedAt],
  });
}
