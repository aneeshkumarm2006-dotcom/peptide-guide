"use client";

import Image, { type ImageProps } from "next/image";
import { createCloudinaryLoader } from "@/lib/images/cloudinary";

export interface SiteImageClientProps extends Omit<ImageProps, "alt" | "loader"> {
  /** Alt text is required on every site image (techstack §8). */
  alt: string;
  /** Passed from the server wrapper when CLOUDINARY_CLOUD_NAME is configured. */
  cloudName?: string;
}

export function SiteImageClient({
  alt,
  cloudName,
  ...props
}: SiteImageClientProps) {
  if (alt.trim().length === 0) {
    throw new Error("SiteImage requires non-empty alt text");
  }

  const loader = createCloudinaryLoader(cloudName);

  return <Image {...props} alt={alt} loader={loader} />;
}
