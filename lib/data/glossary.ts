import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { GlossaryTermModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import {
  serializeGlossaryDetail,
  serializeGlossarySummary,
} from "@/lib/data/serializers";
import type {
  GlossaryTermDetailDTO,
  GlossaryTermSummaryDTO,
} from "@/lib/data/types";

export async function getPublishedGlossaryTerms(): Promise<
  GlossaryTermSummaryDTO[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.glossary);

  await connectToDatabase();
  const docs = await GlossaryTermModel.find({ status: "published" })
    .sort({ term: 1 })
    .lean();

  return docs.map(serializeGlossarySummary);
}

export async function getPublishedGlossarySlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.glossary);

  await connectToDatabase();
  const docs = await GlossaryTermModel.find({ status: "published" })
    .select({ slug: 1, _id: 0 })
    .sort({ slug: 1 })
    .lean();

  return docs.map((doc) => doc.slug);
}

export async function getGlossaryTermBySlug(
  slug: string,
): Promise<GlossaryTermDetailDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.glossary, CACHE_TAGS.glossaryTerm(slug));

  await connectToDatabase();
  const doc = await GlossaryTermModel.findOne({ slug, status: "published" })
    .populate({
      path: "related",
      match: { status: "published" },
    })
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .lean();

  if (!doc) return null;
  return serializeGlossaryDetail(doc);
}
