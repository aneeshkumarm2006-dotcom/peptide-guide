import { z } from "zod";
import { messageKindSchema } from "@/lib/schemas/common";

export const NEWSLETTER_PLACEMENTS = [
  "popup",
  "footer",
  "home",
  "news",
] as const;
export type NewsletterPlacement = (typeof NEWSLETTER_PLACEMENTS)[number];

const emptyToUndefined = (value: unknown): unknown =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalTrimmedString = (max: number, label: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(max, `${label} must be at most ${max} characters`)
      .optional(),
  );

/**
 * Sanitizes an internal path or same-origin URL for pre-filling the contact /
 * error-report "Page URL" input. Rejects protocol-relative URLs and non-http(s) schemes.
 */
export function sanitizePageUrlInput(
  rawValue: string | null | undefined,
): string | undefined {
  if (!rawValue) return undefined;
  const trimmed = rawValue.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  // Disallow ASCII control characters and backslashes.
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return undefined;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

/**
 * Extracts a clean same-origin internal path (pathname + search) from a
 * referring URL, returning empty string for cross-origin URLs or `/contact`.
 */
export function extractReferringPagePath(
  referrer: string | null | undefined,
  currentOrigin: string,
): string {
  if (!referrer || !currentOrigin) return "";
  try {
    const refUrl = new URL(referrer);
    const curUrl = new URL(currentOrigin);
    if (refUrl.origin !== curUrl.origin) {
      return "";
    }
    const normalizedPath = refUrl.pathname.replace(/\/+$/, "") || "/";
    if (
      normalizedPath === "/contact" ||
      normalizedPath.startsWith("/admin") ||
      normalizedPath.startsWith("/newsletter")
    ) {
      return "";
    }
    const combined = `${refUrl.pathname}${refUrl.search}`;
    return sanitizePageUrlInput(combined) ?? "";
  } catch {
    return "";
  }
}

export const safePageUrlSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .max(500, "Page URL must be at most 500 characters")
    .refine(
      (value) => sanitizePageUrlInput(value) !== undefined,
      "Enter a valid site path (starting with /) or http(s) URL",
    )
    .optional(),
);

export const contactSubmissionSchema = z.object({
  kind: messageKindSchema.default("contact"),
  name: optionalTrimmedString(120, "Name"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Valid email is required")),
  pageUrl: safePageUrlSchema,
  subject: optionalTrimmedString(200, "Subject"),
  body: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(5_000, "Message must be at most 5,000 characters"),
  /** Honeypot field: must remain blank for real visitors. */
  website: z.string().max(200).optional().default(""),
  turnstileToken: z.string().trim().max(4_096).optional().default(""),
});
export type ContactSubmissionInput = z.infer<typeof contactSubmissionSchema>;

export const newsletterSubscribeSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Valid email is required")),
  sourcePage: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(500)
      .refine(
        (value) => value.startsWith("/") && !value.startsWith("//"),
        "Source page must be an internal path",
      )
      .optional(),
  ),
  placement: z.enum(NEWSLETTER_PLACEMENTS).default("footer"),
  /** Honeypot field: must remain blank for real visitors. */
  website: z.string().max(200).optional().default(""),
  turnstileToken: z.string().trim().max(4_096).optional().default(""),
});
export type NewsletterSubscribeInput = z.infer<
  typeof newsletterSubscribeSchema
>;

export const confirmTokenSchema = z
  .string()
  .trim()
  .min(16, "Invalid confirmation token")
  .max(256, "Invalid confirmation token")
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid confirmation token");

export const signedUnsubscribeTokenSchema = z
  .string()
  .trim()
  .min(32, "Invalid unsubscribe token")
  .max(512, "Invalid unsubscribe token")
  .regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/, "Invalid unsubscribe token");
