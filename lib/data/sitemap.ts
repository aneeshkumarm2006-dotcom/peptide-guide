import { cacheLife, cacheTag } from "next/cache";

import { connectToDatabase } from "@/lib/db";
import {
  AlternativeModel,
  BlendModel,
  ComparisonModel,
  GlossaryTermModel,
  GoalModel,
  PersonModel,
  PeptideModel,
  PostModel,
  SitePageModel,
  StudyModel,
} from "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";

/** slug -> last update (ISO string), per collection. */
export type ContentDates = Record<
  | "peptides"
  | "alternatives"
  | "blends"
  | "goals"
  | "comparisons"
  | "glossary"
  | "posts"
  | "people"
  | "studies"
  | "pages",
  Record<string, string>
>;

type Dated = { slug?: string; updatedAt?: Date };

function toMap(docs: Dated[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const doc of docs) {
    if (doc.slug && doc.updatedAt) map[doc.slug] = new Date(doc.updatedAt).toISOString();
  }
  return map;
}

/**
 * Last-updated dates for sitemap `<lastmod>`. Which URLs exist is still decided by
 * the slug getters; this only supplies dates. Tagged like those getters, so an
 * admin save refreshes the sitemap along with the page.
 */
export async function getContentDates(): Promise<ContentDates> {
  "use cache";
  cacheLife("hours");
  cacheTag(
    CACHE_TAGS.peptides,
    CACHE_TAGS.blends,
    CACHE_TAGS.goals,
    CACHE_TAGS.comparisons,
    CACHE_TAGS.glossary,
    CACHE_TAGS.posts,
    CACHE_TAGS.people,
    CACHE_TAGS.studies,
    CACHE_TAGS.pages,
  );

  await connectToDatabase();
  const fields = { slug: 1, updatedAt: 1, _id: 0 };
  const [peptides, alternatives, blends, goals, comparisons, glossary, posts, people, studies, pages] =
    await Promise.all([
      PeptideModel.find({}, fields).lean<Dated[]>(),
      AlternativeModel.find({}, { peptide: 1, updatedAt: 1 })
        .populate({ path: "peptide", select: "slug" })
        .lean<Array<{ peptide?: { slug?: string } | null; updatedAt?: Date }>>(),
      BlendModel.find({}, fields).lean<Dated[]>(),
      GoalModel.find({}, fields).lean<Dated[]>(),
      ComparisonModel.find({}, fields).lean<Dated[]>(),
      GlossaryTermModel.find({}, fields).lean<Dated[]>(),
      PostModel.find({}, fields).lean<Dated[]>(),
      PersonModel.find({}, fields).lean<Dated[]>(),
      StudyModel.find({}, fields).lean<Dated[]>(),
      SitePageModel.find({}, fields).lean<Dated[]>(),
    ]);

  return {
    peptides: toMap(peptides),
    alternatives: toMap(
      alternatives.map((doc) => ({ slug: doc.peptide?.slug, updatedAt: doc.updatedAt })),
    ),
    blends: toMap(blends),
    goals: toMap(goals),
    comparisons: toMap(comparisons),
    glossary: toMap(glossary),
    posts: toMap(posts),
    people: toMap(people),
    studies: toMap(studies),
    pages: toMap(pages),
  };
}
