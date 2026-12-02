import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AdminUnauthorizedError, requireAdmin } from "@/lib/admin/auth";
import { getServerEnv } from "@/lib/env";

const signBodySchema = z.object({
  paramsToSign: z
    .record(z.string(), z.union([z.string(), z.number()]))
    .optional(),
});

const CLOUDINARY_FOLDER = "my-peptide-guide";

/**
 * Generates a server-signed Cloudinary upload signature for the admin upload
 * widget. Protected by `proxy.ts` and `requireAdmin()`. Never exposes
 * `CLOUDINARY_API_SECRET`.
 */
export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch (err) {
    if (err instanceof AdminUnauthorizedError) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: { "X-Robots-Tag": "noindex, nofollow" } },
      );
    }
    throw err;
  }

  const env = getServerEnv();
  if (
    !env.CLOUDINARY_CLOUD_NAME ||
    !env.CLOUDINARY_API_KEY ||
    !env.CLOUDINARY_API_SECRET
  ) {
    return NextResponse.json(
      { error: "Cloudinary credentials are not configured." },
      { status: 503, headers: { "X-Robots-Tag": "noindex, nofollow" } },
    );
  }

  let parsedBody: z.infer<typeof signBodySchema> = {};
  try {
    const json = (await request.json()) as unknown;
    const result = signBodySchema.safeParse(json);
    if (result.success) {
      parsedBody = result.data;
    }
  } catch {
    // Allow empty body.
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign: Record<string, string | number> = {
    ...(parsedBody.paramsToSign ?? {}),
    folder: CLOUDINARY_FOLDER,
    timestamp: parsedBody.paramsToSign?.timestamp ?? timestamp,
  };

  // Cloudinary signing spec: sort keys alphabetically, join `k=v` with `&`, append secret, SHA-1 hex.
  const serialized = Object.keys(paramsToSign)
    .filter((key) => {
      const value = paramsToSign[key];
      return value !== undefined && value !== "";
    })
    .sort()
    .map((key) => `${key}=${paramsToSign[key]}`)
    .join("&");

  const signature = createHash("sha1")
    .update(`${serialized}${env.CLOUDINARY_API_SECRET}`)
    .digest("hex");

  return NextResponse.json(
    {
      signature,
      timestamp: Number(paramsToSign.timestamp),
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      folder: CLOUDINARY_FOLDER,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}
