import type { ImageLoader, ImageLoaderProps } from "next/image";

export interface CloudinaryUrlOptions {
  cloudName: string;
  width: number;
  quality?: number | "auto";
}

/**
 * Resolves a local `public/` image path when Cloudinary env vars are blank.
 * Paths already starting with `/` are preserved; bare asset IDs map under `/images/`.
 */
export function resolveLocalImagePath(src: string): string {
  const trimmed = src.trim();
  if (!trimmed) {
    throw new Error("Image src / publicId cannot be empty");
  }
  if (trimmed.startsWith("/") || trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `/images/${trimmed.replace(/^\/+/, "")}`;
}

/**
 * Builds an optimized Cloudinary delivery URL (`f_auto`, responsive `w_`, `c_limit`).
 */
export function buildCloudinaryUrl(
  publicId: string,
  options: CloudinaryUrlOptions,
): string {
  const cleanCloud = encodeURIComponent(options.cloudName.trim());
  const cleanId = publicId.trim().replace(/^\/+/, "");
  const width = Math.max(1, Math.round(options.width));
  const quality = options.quality ?? "auto";

  return `https://res.cloudinary.com/${cleanCloud}/image/upload/f_auto,q_${quality},w_${width},c_limit/${cleanId}`;
}

/**
 * Creates a `next/image` loader that delivers from Cloudinary when `cloudName`
 * is configured, and transparently falls back to local `public/` images when
 * Cloudinary env vars are blank.
 */
export function createCloudinaryLoader(cloudName?: string): ImageLoader {
  const normalizedCloud = cloudName?.trim();

  return ({ src, width, quality }: ImageLoaderProps): string => {
    const trimmed = src.trim();

    if (
      !normalizedCloud ||
      trimmed.startsWith("/") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://")
    ) {
      return resolveLocalImagePath(trimmed);
    }

    return buildCloudinaryUrl(trimmed, {
      cloudName: normalizedCloud,
      width,
      quality: quality ?? "auto",
    });
  };
}
