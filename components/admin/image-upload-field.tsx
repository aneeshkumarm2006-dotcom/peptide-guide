"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { SiteImageClient } from "@/components/site/site-image-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminUploadConfig } from "@/lib/admin/upload-config";
import type { ImageAsset } from "@/lib/schemas/common";

interface CloudinaryWidgetResult {
  event?: string;
  info?: {
    public_id?: string;
    width?: number;
    height?: number;
  };
}

interface CloudinaryGlobal {
  createUploadWidget: (
    options: Record<string, unknown>,
    callback: (error: unknown, result: CloudinaryWidgetResult) => void,
  ) => { open: () => void };
}

declare global {
  interface Window {
    cloudinary?: CloudinaryGlobal;
  }
}

let cloudinaryScriptPromise: Promise<void> | null = null;

function loadCloudinaryWidgetScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser required"));
  }
  if (window.cloudinary) {
    return Promise.resolve();
  }
  if (!cloudinaryScriptPromise) {
    cloudinaryScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://upload-widget.cloudinary.com/latest/global/all.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () =>
        reject(new Error("Failed to load Cloudinary upload widget."));
      document.head.appendChild(script);
    });
  }
  return cloudinaryScriptPromise;
}

export interface ImageUploadFieldProps {
  label: string;
  value: ImageAsset | null;
  onChange: (next: ImageAsset | null) => void;
  uploadConfig: AdminUploadConfig;
  error?: string;
}

/**
 * Image upload & metadata editor:
 * - Uses Cloudinary Upload Widget (signed via `/api/admin/uploads/cloudinary-sign`)
 *   whenever `CLOUDINARY_*` env vars are set.
 * - Falls back to local dev upload (`/api/admin/uploads/local` -> `public/uploads/`)
 *   in development only.
 * - Requires non-empty alt text whenever an image is attached.
 */
export function ImageUploadField({
  label,
  value,
  onChange,
  uploadConfig,
  error,
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const openCloudinaryWidget = async () => {
    setUploadError(null);
    setUploading(true);
    try {
      await loadCloudinaryWidgetScript();
      if (!window.cloudinary || !uploadConfig.cloudName || !uploadConfig.apiKey) {
        throw new Error("Cloudinary upload widget is unavailable.");
      }

      const widget = window.cloudinary.createUploadWidget(
        {
          cloudName: uploadConfig.cloudName,
          apiKey: uploadConfig.apiKey,
          folder: "my-peptide-guide",
          sources: ["local", "url"],
          multiple: false,
          resourceType: "image",
          clientAllowedFormats: ["png", "jpg", "jpeg", "webp"],
          maxImageFileSize: 5_000_000,
          uploadSignature: async (
            callback: (signature: string) => void,
            paramsToSign: Record<string, string | number>,
          ) => {
            const res = await fetch("/api/admin/uploads/cloudinary-sign", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ paramsToSign }),
            });
            const payload = (await res.json()) as {
              signature?: string;
              error?: string;
            };
            if (!res.ok || !payload.signature) {
              setUploadError(
                payload.error ?? "Failed to sign Cloudinary upload.",
              );
              return;
            }
            callback(payload.signature);
          },
        },
        (err, result) => {
          if (err) {
            setUploadError("Cloudinary upload failed.");
            setUploading(false);
            return;
          }
          if (result.event === "success" && result.info?.public_id) {
            onChange({
              publicId: result.info.public_id,
              alt: value?.alt ?? "",
              width: result.info.width,
              height: result.info.height,
              caption: value?.caption,
            });
            setUploading(false);
          } else if (result.event === "close") {
            setUploading(false);
          }
        },
      );

      widget.open();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not open Cloudinary widget.",
      );
      setUploading(false);
    }
  };

  const handleLocalFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/admin/uploads/local", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        publicId?: string;
        width?: number;
        height?: number;
        error?: string;
      };

      if (!response.ok || !payload.publicId) {
        setUploadError(payload.error ?? "Upload failed.");
        return;
      }

      onChange({
        publicId: payload.publicId,
        alt: value?.alt ?? "",
        width: payload.width,
        height: payload.height,
        caption: value?.caption,
      });
    } catch {
      setUploadError("Network error while uploading image.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const updateField = (patch: Partial<ImageAsset>) => {
    if (!value) {
      onChange({
        publicId: patch.publicId ?? "",
        alt: patch.alt ?? "",
        width: patch.width,
        height: patch.height,
        caption: patch.caption,
      });
      return;
    }
    onChange({ ...value, ...patch });
  };

  const altMissing = Boolean(value?.publicId.trim() && !value.alt.trim());

  return (
    <div className="space-y-3 rounded-lg border border-border bg-paper/40 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[13.5px] font-medium text-ink">{label}</p>
          <p className="text-[12px] text-eyebrow">
            {uploadConfig.cloudinaryEnabled
              ? `Cloudinary (${uploadConfig.cloudName}) · alt text required`
              : uploadConfig.allowLocalUpload
                ? "Dev mode: saves into public/uploads/ · alt text required"
                : "Configure CLOUDINARY_* env vars to enable production uploads."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {uploadConfig.cloudinaryEnabled ? (
            <Button
              type="button"
              variant="light"
              shape="compact"
              size="compact"
              disabled={uploading}
              onClick={openCloudinaryWidget}
            >
              <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{uploading ? "Opening..." : "Upload via Cloudinary"}</span>
            </Button>
          ) : uploadConfig.allowLocalUpload ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleLocalFileChange}
                className="sr-only"
                id={`local-upload-${label.toLowerCase().replace(/\s+/g, "-")}`}
              />
              <Button
                type="button"
                variant="light"
                shape="compact"
                size="compact"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploading ? "Uploading..." : "Upload image (dev)"}</span>
              </Button>
            </>
          ) : null}

          {value ? (
            <Button
              type="button"
              variant="ghost"
              shape="compact"
              size="compact"
              onClick={() => onChange(null)}
              className="text-destructive hover:bg-status-restricted-bg"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </Button>
          ) : null}
        </div>
      </div>

      {uploadError ? (
        <Alert variant="destructive">
          <AlertDescription>{uploadError}</AlertDescription>
        </Alert>
      ) : null}

      {value ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[120px_1fr]">
          <div className="overflow-hidden rounded-md border border-border bg-card flex items-center justify-center p-1.5 min-h-[96px]">
            {value.publicId.trim() ? (
              <SiteImageClient
                src={value.publicId}
                alt={value.alt.trim() || "Uploaded image preview"}
                width={value.width ?? 240}
                height={value.height ?? 160}
                cloudName={uploadConfig.cloudName}
                className="max-h-[96px] w-auto object-contain"
              />
            ) : (
              <span className="text-[11.5px] text-eyebrow">No image</span>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="space-y-1">
              <Label htmlFor="img-public-id">Image path or Cloudinary public ID</Label>
              <Input
                id="img-public-id"
                compact
                value={value.publicId}
                onChange={(e) => updateField({ publicId: e.target.value })}
                placeholder="/uploads/... or my-peptide-guide/..."
                className="font-mono text-[13px]"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="img-alt-text">
                Alt text <span className="text-destructive">*</span>
              </Label>
              <Input
                id="img-alt-text"
                compact
                value={value.alt}
                onChange={(e) => updateField({ alt: e.target.value })}
                placeholder="Describe what the image shows for screen readers"
                aria-invalid={altMissing || Boolean(error)}
              />
              {altMissing ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  Alt text is required before saving an image.
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-1">
                <Label htmlFor="img-caption">Caption (optional)</Label>
                <Input
                  id="img-caption"
                  compact
                  value={value.caption ?? ""}
                  onChange={(e) =>
                    updateField({ caption: e.target.value || undefined })
                  }
                  placeholder="Optional caption"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="img-width">Width (px)</Label>
                <Input
                  id="img-width"
                  compact
                  type="number"
                  min={1}
                  value={value.width ?? ""}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    updateField({
                      width: Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
                    });
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="img-height">Height (px)</Label>
                <Input
                  id="img-height"
                  compact
                  type="number"
                  min={1}
                  value={value.height ?? ""}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    updateField({
                      height: Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
                    });
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 text-[12.5px] text-eyebrow">
          <span>No image attached.</span>
          <Button
            type="button"
            variant="ghost"
            shape="compact"
            size="compact"
            onClick={() => onChange({ publicId: "", alt: "" })}
          >
            Enter image path manually
          </Button>
        </div>
      )}

      {error ? (
        <p role="alert" className="text-[12.5px] font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
