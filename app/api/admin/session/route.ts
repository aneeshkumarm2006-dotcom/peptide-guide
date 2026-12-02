import { NextResponse } from "next/server";
import { AdminUnauthorizedError, requireAdmin } from "@/lib/admin/auth";

export async function GET() {
  try {
    const admin = await requireAdmin();
    return NextResponse.json(
      {
        authenticated: true,
        email: admin.email,
        expiresAt: new Date(admin.expiresAt).toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      },
    );
  } catch (error: unknown) {
    if (error instanceof AdminUnauthorizedError) {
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
    throw error;
  }
}
