import { NextResponse, type NextRequest } from "next/server";
import { AdminUnauthorizedError, requireAdmin } from "@/lib/admin/auth";
import { formatSubscribersCsv } from "@/lib/admin/csv";
import { connectToDatabase } from "@/lib/db";
import { SubscriberModel } from "@/lib/models/index";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Authenticated RFC 4180 CSV export of newsletter subscribers.
 * Protected by both `proxy.ts` and `requireAdmin()`.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
  } catch (err) {
    if (err instanceof AdminUnauthorizedError) {
      return NextResponse.json(
        { error: "Unauthorized" },
        {
          status: 401,
          headers: {
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
          },
        },
      );
    }
    throw err;
  }

  const status = request.nextUrl.searchParams.get("status")?.trim() ?? "";
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  const filter: Record<string, unknown> = {};
  if (status && ["pending", "confirmed", "unsubscribed"].includes(status)) {
    filter.status = status;
  }
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ email: regex }, { sourcePage: regex }];
  }

  await connectToDatabase();
  const docs = await SubscriberModel.find(filter)
    .sort({ createdAt: -1 })
    .select({
      email: 1,
      status: 1,
      sourcePage: 1,
      createdAt: 1,
      confirmedAt: 1,
      unsubscribedAt: 1,
    })
    .lean();

  const csv = formatSubscribersCsv(docs);
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="subscribers-${dateStamp}.csv"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
