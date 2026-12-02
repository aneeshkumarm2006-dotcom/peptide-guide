import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { RedirectModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { serializeRedirect } from "@/lib/data/serializers";
import type { RedirectRuleDTO } from "@/lib/data/types";

/**
 * Cached redirect list tagged `redirects`. Invalidated via `revalidateRedirects()`
 * whenever an admin edits a slug or saves a redirect rule.
 */
export async function getPublishedRedirects(): Promise<RedirectRuleDTO[]> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.redirects);

  await connectToDatabase();
  const docs = await RedirectModel.find({})
    .select({ from: 1, to: 1, code: 1, _id: 0 })
    .sort({ from: 1 })
    .lean();

  return docs.map(serializeRedirect);
}

/** Returns a plain object map keyed by normalized source path for fast lookup. */
export async function getRedirectRecord(): Promise<
  Record<string, RedirectRuleDTO>
> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.redirects);

  const list = await getPublishedRedirects();
  const record: Record<string, RedirectRuleDTO> = {};
  for (const rule of list) {
    record[rule.from] = rule;
  }
  return record;
}
