import { getServerEnv } from "@/lib/env";

export interface AdminUploadConfig {
  cloudinaryEnabled: boolean;
  cloudName?: string;
  apiKey?: string;
  allowLocalUpload: boolean;
}

/**
 * Returns non-secret upload configuration for the admin image widget.
 * Never returns `CLOUDINARY_API_SECRET`.
 */
export function getAdminUploadConfig(): AdminUploadConfig {
  const env = getServerEnv();
  const cloudinaryEnabled = Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_SECRET,
  );
  return {
    cloudinaryEnabled,
    cloudName: cloudinaryEnabled ? env.CLOUDINARY_CLOUD_NAME : undefined,
    apiKey: cloudinaryEnabled ? env.CLOUDINARY_API_KEY : undefined,
    allowLocalUpload: !cloudinaryEnabled && env.NODE_ENV !== "production",
  };
}
