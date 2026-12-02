import { connectToDatabase } from "@/lib/db";
import { RedirectModel } from "@/lib/models/index";
import { revalidateRedirects } from "@/lib/data/revalidate";
import {
  planSlugRedirects,
  type PlannedSlugRedirect,
  type PublicPathTarget,
} from "@/lib/admin/slug-redirects";

/**
 * Persists automatic 301 redirects when an entity's canonical public slug (or
 * post type) changes:
 * 1. Removes any redirect whose `from` equals the new path (prevents loops).
 * 2. Updates any existing redirects whose `to` pointed at the old path so they
 *    point directly to the new path (prevents multi-hop redirect chains).
 * 3. Upserts the new `from -> to` 301 rule.
 * 4. Revalidates the cached `redirects` tag and clears the proxy cache.
 */
export async function applySlugRedirects(
  previous: PublicPathTarget,
  next: PublicPathTarget,
): Promise<PlannedSlugRedirect[]> {
  const planned = planSlugRedirects(previous, next);
  if (planned.length === 0) {
    return [];
  }

  await connectToDatabase();

  for (const rule of planned) {
    await RedirectModel.deleteOne({ from: rule.to });
    await RedirectModel.updateMany(
      { to: rule.from },
      { $set: { to: rule.to } },
    );
    await RedirectModel.findOneAndUpdate(
      { from: rule.from },
      {
        $set: {
          to: rule.to,
          code: rule.code,
          note: rule.note,
        },
        $setOnInsert: {
          sample: false,
        },
      },
      { upsert: true },
    );
  }

  revalidateRedirects({ immediate: true });
  return planned;
}
