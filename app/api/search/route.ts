import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { executeAutocompleteSearch } from "@/lib/search/query";

const searchQuerySchema = z.object({
  q: z.string().trim().max(120).default(""),
  type: z.enum(["peptide", "glossary", "post"]).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const parsed = searchQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
    type: searchParams.get("type") || undefined,
    limit: searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid search parameters",
        issues: parsed.error.issues.map((issue) => issue.message),
      },
      { status: 400 },
    );
  }

  const payload = await executeAutocompleteSearch(parsed.data.q, {
    type: parsed.data.type,
    limit: parsed.data.limit,
  });

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
