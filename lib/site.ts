/**
 * Site constants. Imported by client components (the header brand), so this file
 * must stay free of Zod and `lib/env.ts`: pulling them in would add the whole
 * validation library to every public page.
 */

export const SITE_NAME = "My Peptide Guide" as const;
export const DEFAULT_SITE_URL = "http://localhost:3000" as const;

export function normalizeSiteUrl(rawUrl?: string): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return DEFAULT_SITE_URL;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`SITE_URL is not a valid URL: ${trimmed}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`SITE_URL must start with http:// or https://: ${trimmed}`);
  }
  return trimmed.replace(/\/+$/, "");
}

export function getSiteUrl(): string {
  return normalizeSiteUrl(process.env.SITE_URL);
}

export function absoluteUrl(path = "/"): string {
  const base = getSiteUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return normalizedPath === "/" ? base : `${base}${normalizedPath}`;
}
