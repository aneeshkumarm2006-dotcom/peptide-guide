import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { BlendModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import {
  serializeBlendDetail,
  serializeBlendSummary,
} from "@/lib/data/serializers";
import type { BlendDetailDTO, BlendSummaryDTO } from "@/lib/data/types";

export async function getPublishedBlends(): Promise<BlendSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.blends, CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await BlendModel.find({ status: "published" })
    .populate({ path: "components.peptide", match: { status: "published" } })
    .sort({ name: 1 })
    .lean();

  return docs.map(serializeBlendSummary);
}

export async function getPublishedBlendSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.blends);

  await connectToDatabase();
  const docs = await BlendModel.find({ status: "published" })
    .select({ slug: 1, _id: 0 })
    .sort({ slug: 1 })
    .lean();

  return docs.map((doc) => doc.slug);
}

export async function getBlendBySlug(
  slug: string,
): Promise<BlendDetailDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.blends, CACHE_TAGS.blend(slug), CACHE_TAGS.peptides);

  await connectToDatabase();
  const doc = await BlendModel.findOne({ slug, status: "published" })
    .populate({ path: "components.peptide", match: { status: "published" } })
    .populate({ path: "studies" })
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .lean();

  if (!doc) return null;
  return serializeBlendDetail(doc);
}

/** Published blends that contain the given peptide, for links from its profile. */
export async function getBlendsForPeptide(
  peptideId: string,
): Promise<BlendSummaryDTO[]> {
  const blends = await getPublishedBlends();
  return blends.filter((blend) =>
    blend.components.some((component) => component.peptide.id === peptideId),
  );
}
