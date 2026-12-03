import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { PostModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import {
  serializePostDetail,
  serializePostSummary,
} from "@/lib/data/serializers";
import type { PostDetailDTO, PostSummaryDTO } from "@/lib/data/types";
import type { PostType } from "@/lib/schemas/index";

export async function getPublishedPosts(
  type?: PostType,
  limit?: number,
): Promise<PostSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.posts);

  await connectToDatabase();
  const filter: { status: "published"; type?: PostType } = {
    status: "published",
  };
  if (type) {
    filter.type = type;
  }

  let query = PostModel.find(filter)
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .sort({ publishedAt: -1, updatedAt: -1 });

  if (typeof limit === "number" && limit > 0) {
    query = query.limit(limit);
  }

  const docs = await query.lean();
  return docs.map(serializePostSummary);
}

export async function getPublishedPostSlugs(
  type?: PostType,
): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.posts);

  await connectToDatabase();
  const filter: { status: "published"; type?: PostType } = {
    status: "published",
  };
  if (type) {
    filter.type = type;
  }

  const docs = await PostModel.find(filter)
    .select({ slug: 1, _id: 0 })
    .sort({ slug: 1 })
    .lean();

  return docs.map((doc) => doc.slug);
}

export async function getPostBySlug(
  slug: string,
  type?: PostType,
): Promise<PostDetailDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.posts, CACHE_TAGS.post(slug));

  await connectToDatabase();
  const filter: { slug: string; status: "published"; type?: PostType } = {
    slug,
    status: "published",
  };
  if (type) {
    filter.type = type;
  }

  const doc = await PostModel.findOne(filter)
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .populate({ path: "relatedPeptides", match: { status: "published" } })
    .populate({
      path: "relatedPosts",
      match: { status: "published" },
      select: "title slug type dek status",
    })
    .populate({ path: "studies" })
    .lean();

  if (!doc) return null;
  return serializePostDetail(doc);
}

export async function getPostsForPeptide(
  peptideId: string,
  limit?: number,
): Promise<PostSummaryDTO[]> {
  return getPostsForPeptides([peptideId], limit);
}

/**
 * Returns published guides and news posts referencing any of the given
 * peptide IDs, driving data-backed cross-links from profiles, goals, and comparisons.
 */
export async function getPostsForPeptides(
  peptideIds: readonly string[],
  limit?: number,
): Promise<PostSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.posts, CACHE_TAGS.peptides);

  const uniqueIds = Array.from(new Set(peptideIds.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  await connectToDatabase();
  let query = PostModel.find({
    status: "published",
    relatedPeptides: { $in: uniqueIds },
  })
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .sort({ publishedAt: -1, updatedAt: -1 });

  if (typeof limit === "number" && limit > 0) {
    query = query.limit(limit);
  }

  const docs = await query.lean();
  return docs.map(serializePostSummary);
}
