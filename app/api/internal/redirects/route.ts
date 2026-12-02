import { NextResponse } from "next/server";
import { getPublishedRedirects } from "@/lib/data/redirects";

/**
 * Internal cached redirect endpoint consumed by `proxy.ts`.
 * `getPublishedRedirects()` uses `'use cache'` + `cacheTag('redirects')`, so
 * MongoDB is queried only on cache miss or after `revalidateRedirects()`.
 */
export async function GET() {
  try {
    const redirects = await getPublishedRedirects();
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
