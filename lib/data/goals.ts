import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { GoalModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import {
  serializeGoalDetail,
  serializeGoalSummary,
} from "@/lib/data/serializers";
import type {
  GoalDetailDTO,
  GoalRefDTO,
  GoalSummaryDTO,
} from "@/lib/data/types";

export async function getPublishedGoals(): Promise<GoalSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.goals, CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await GoalModel.find({ status: "published" })
    .populate({
      path: "peptides",
      match: { status: "published" },
      select: "_id status",
    })
    .sort({ displayOrder: 1, name: 1 })
    .lean();

  return docs.map((doc) => serializeGoalSummary(doc));
}

export async function getPublishedGoalSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.goals);

  await connectToDatabase();
  const docs = await GoalModel.find({ status: "published" })
    .select({ slug: 1, _id: 0 })
    .sort({ displayOrder: 1, slug: 1 })
    .lean();

  return docs.map((doc) => doc.slug);
}

export async function getGoalBySlug(
  slug: string,
): Promise<GoalDetailDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.goals, CACHE_TAGS.goal(slug), CACHE_TAGS.peptides);

  await connectToDatabase();
  const doc = await GoalModel.findOne({ slug, status: "published" })
    .populate({
      path: "peptides",
      match: { status: "published" },
      populate: { path: "studies" },
    })
    .populate({
      path: "relatedGoals",
      match: { status: "published" },
      select: "name slug status",
    })
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .lean();

  if (!doc) return null;
  return serializeGoalDetail(doc);
}

/** A published goal hub with the ids of the peptides it lists. */
export interface GoalMembershipDTO extends GoalRefDTO {
  peptideIds: string[];
}

/**
 * Published goal hubs in display order, each with its listed peptide ids.
 * Drives the category filter and card chips on the peptide browser.
 */
export async function getGoalMemberships(): Promise<GoalMembershipDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.goals, CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await GoalModel.find({ status: "published" })
    .select({ name: 1, slug: 1, peptides: 1 })
    .sort({ displayOrder: 1, name: 1 })
    .lean();

  return docs.map((doc) => ({
    id: doc._id.toHexString(),
    name: doc.name,
    slug: doc.slug,
    peptideIds: (doc.peptides ?? []).map((id) => String(id)),
  }));
}

/**
 * Returns published goal hubs containing any of the given peptide IDs,
 * driving data-backed related links from guides, news, and comparisons.
 */
export async function getGoalsForPeptides(
  peptideIds: readonly string[],
): Promise<GoalRefDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.goals, CACHE_TAGS.peptides);

  const uniqueIds = Array.from(new Set(peptideIds.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  await connectToDatabase();
  const docs = await GoalModel.find({
    status: "published",
    peptides: { $in: uniqueIds },
  })
    .select({ name: 1, slug: 1 })
    .sort({ displayOrder: 1, name: 1 })
    .lean();

  return docs.map((doc) => ({
    id: doc._id.toHexString(),
    name: doc.name,
    slug: doc.slug,
  }));
}
