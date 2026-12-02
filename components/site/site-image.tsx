import { getServerEnv } from "@/lib/env";
import {
  SiteImageClient,
  type SiteImageClientProps,
} from "@/components/site/site-image-client";

export type SiteImageProps = Omit<SiteImageClientProps, "cloudName">;

/**
 * Server wrapper for `next/image` with Cloudinary delivery and automatic local
 * `public/` fallback when `CLOUDINARY_CLOUD_NAME` is blank. Alt text is
 * strictly required by TypeScript type and runtime check.
 */
export function SiteImage(props: SiteImageProps) {
  const { CLOUDINARY_CLOUD_NAME } = getServerEnv();
  return <SiteImageClient {...props} cloudName={CLOUDINARY_CLOUD_NAME} />;
}
