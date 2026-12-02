import { siteUrlSchema } from "@/lib/env";

export const SITE_NAME = "My Peptide Guide" as const;
export const DEFAULT_SITE_URL = "http://localhost:3000" as const;

export function normalizeSiteUrl(rawUrl?: string): string {
  const parsed = siteUrlSchema.parse(rawUrl);
  return (parsed ?? DEFAULT_SITE_URL).replace(/\/+$/, "");
}

export function getSiteUrl(): string {
  return normalizeSiteUrl(process.env.SITE_URL);
}

export function absoluteUrl(path = "/"): string {
  const base = getSiteUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return normalizedPath === "/" ? base : `${base}${normalizedPath}`;
}
