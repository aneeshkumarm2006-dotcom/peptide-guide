import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { SitePageModel } from "@/lib/models/index";
import "@/lib/models/index";
import { serializeSitePage } from "@/lib/data/serializers";
import { CACHE_TAGS } from "@/lib/data/tags";
import type { SitePageDTO } from "@/lib/data/types";

export async function getPublishedSitePages(): Promise<SitePageDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.pages);

  await connectToDatabase();
  const docs = await SitePageModel.find({ status: "published" })
    .sort({ slug: 1 })
    .lean();

  return docs.map(serializeSitePage);
}

export async function getSitePageBySlug(
  slug: string,
): Promise<SitePageDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.pages, CACHE_TAGS.page(slug));

  await connectToDatabase();
  const doc = await SitePageModel.findOne({ slug, status: "published" }).lean();
  if (!doc) return null;
  return serializeSitePage(doc);
}
