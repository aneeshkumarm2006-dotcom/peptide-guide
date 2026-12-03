import { NextResponse } from "next/server";
import { reverseComparisonSlug } from "@/lib/compare/comparison-helpers";
import { getPublishedComparisonSlugs } from "@/lib/data/comparisons";
import { getPublishedRedirects } from "@/lib/data/redirects";
import type { RedirectRuleDTO } from "@/lib/data/types";

/**
 * Internal cached redirect endpoint consumed by `proxy.ts`.
 * Merges explicit `redirects` rules with automatic canonical comparison
 * redirects (`/compare/{b}-vs-{a}` -> `/compare/{a}-vs-{b}`) from cached
 * `'use cache'` reads so `proxy.ts` serves true HTTP 301s with zero DB reads
 * per request.
 */
export async function GET() {
  try {
    const [explicitRedirects, comparisonSlugs] = await Promise.all([
      getPublishedRedirects(),
      getPublishedComparisonSlugs().catch(() => [] as string[]),
    ]);

    const seenFrom = new Set(explicitRedirects.map((rule) => rule.from));
    const derivedComparisonRedirects: RedirectRuleDTO[] = [];

    for (const canonicalSlug of comparisonSlugs) {
      const reversed = reverseComparisonSlug(canonicalSlug);
      if (!reversed || reversed === canonicalSlug) continue;
      const from = `/compare/${reversed}`;
      if (seenFrom.has(from)) continue;
      seenFrom.add(from);
      derivedComparisonRedirects.push({
        from,
        to: `/compare/${canonicalSlug}`,
        code: 301,
      });
    }

    const redirects = [...explicitRedirects, ...derivedComparisonRedirects];

    return NextResponse.json(
      { redirects },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return NextResponse.json({ redirects: [] }, { status: 200 });
  }
}
