import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { AdminUnauthorizedError, requireAdmin } from "@/lib/admin/auth";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

interface DetectedImage {
  ext: "png" | "jpg" | "webp" | "gif";
  width?: number;
  height?: number;
}

/**
 * Inspects binary magic bytes to verify the uploaded buffer is a genuine
 * raster image and extracts dimensions where available.
 */
function detectRasterImage(buffer: Buffer): DetectedImage | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    const width = buffer.length >= 24 ? buffer.readUInt32BE(16) : undefined;
    const height = buffer.length >= 24 ? buffer.readUInt32BE(20) : undefined;
    return { ext: "png", width, height };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    let offset = 2;
    while (offset + 8 < buffer.length) {
      if (buffer[offset] !== 0xff) break;
      const marker = buffer[offset + 1]!;
      const size = buffer.readUInt16BE(offset + 2);
      // SOF0 / SOF1 / SOF2 markers carry dimensions
      if (
        (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) &&
        offset + 9 < buffer.length
      ) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        return { ext: "jpg", width, height };
      }
      if (size < 2) break;
      offset += 2 + size;
    }
    return { ext: "jpg" };
  }

  // GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    const width = buffer.readUInt16LE(6);
    const height = buffer.readUInt16LE(8);
    return { ext: "gif", width, height };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp" };
  }

  return null;
}

/**
 * Dev-only fallback upload endpoint writing raster images into `public/uploads/`
 * when Cloudinary env vars are blank. Strictly disabled in production.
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

  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        error:
          "Local uploads are disabled in production. Configure CLOUDINARY_* env vars.",
      },
      { status: 403, headers: { "X-Robots-Tag": "noindex, nofollow" } },
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "No image file provided." },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "Image must be between 1 byte and 5 MB." },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectRasterImage(buffer);
  if (!detected) {
    return NextResponse.json(
      { error: "Unsupported image format. Upload PNG, JPEG, WebP, or GIF." },
      { status: 400 },
    );
  }

  const baseSlug = path
    .basename(file.name, path.extname(file.name))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  const fileName = `${Date.now()}-${baseSlug || "upload"}-${randomBytes(4).toString("hex")}.${detected.ext}`;
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });
  await writeFile(path.join(uploadsDir, fileName), buffer);

  return NextResponse.json(
    {
      ok: true,
      publicId: `/uploads/${fileName}`,
      width: detected.width,
      height: detected.height,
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
