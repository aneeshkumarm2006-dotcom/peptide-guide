import { z } from "zod";

/** Canonical publication status shared by content collections. */
export const CONTENT_STATUSES = ["draft", "published"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/** D6 canonical 4-tier evidence grades. */
export const EVIDENCE_GRADES = ["A", "B", "C", "D"] as const;
export type EvidenceGrade = (typeof EVIDENCE_GRADES)[number];

/** D7 canonical legal-status categories (never name regulators in badge labels). */
export const LEGAL_STATUSES = [
  "approved",
  "compoundable",
  "research-only",
  "restricted",
] as const;
export type LegalStatus = (typeof LEGAL_STATUSES)[number];

/** PRD §7/§9 ordering: approved medicines before compoundable/research/restricted. */
export const LEGAL_STATUS_PRIORITY: Readonly<Record<LegalStatus, number>> = {
  approved: 0,
  compoundable: 1,
  "research-only": 2,
  restricted: 3,
};

/** Study designs matching StudyTable and PRD §10. */
export const STUDY_TYPES = [
  "RCT",
  "Observational",
  "Animal",
  "In vitro",
] as const;
export type StudyType = (typeof STUDY_TYPES)[number];

export const PERSON_ROLES = ["author", "reviewer", "both"] as const;
export type PersonRole = (typeof PERSON_ROLES)[number];

export const POST_TYPES = ["guide", "news"] as const;
export type PostType = (typeof POST_TYPES)[number];

export const SUBSCRIBER_STATUSES = [
  "pending",
  "confirmed",
  "unsubscribed",
] as const;
export type SubscriberStatus = (typeof SUBSCRIBER_STATUSES)[number];

export const MESSAGE_KINDS = ["contact", "error-report"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const MESSAGE_STATUSES = ["new", "read", "resolved"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export const REDIRECT_CODES = [301, 302, 307, 308] as const;
export type RedirectCode = (typeof REDIRECT_CODES)[number];

export const SYRINGE_TYPES = ["U-100", "U-50", "U-30"] as const;
export type SyringeType = (typeof SYRINGE_TYPES)[number];

export const SIDE_EFFECT_SEVERITIES = [
  "common",
  "less-common",
  "serious",
] as const;
export type SideEffectSeverity = (typeof SIDE_EFFECT_SEVERITIES)[number];

export const INTERACTION_SEVERITIES = ["avoid", "caution", "monitor"] as const;
export type InteractionSeverity = (typeof INTERACTION_SEVERITIES)[number];

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
export const PMID_REGEX = /^\d{1,12}$/;
export const DOI_REGEX = /^10\.\d{4,9}\/\S+$/;

export const contentStatusSchema = z.enum(CONTENT_STATUSES);
export const evidenceGradeSchema = z.enum(EVIDENCE_GRADES);
export const legalStatusSchema = z.enum(LEGAL_STATUSES);
export const studyTypeSchema = z.enum(STUDY_TYPES);
export const personRoleSchema = z.enum(PERSON_ROLES);
export const postTypeSchema = z.enum(POST_TYPES);
export const subscriberStatusSchema = z.enum(SUBSCRIBER_STATUSES);
export const messageKindSchema = z.enum(MESSAGE_KINDS);
export const messageStatusSchema = z.enum(MESSAGE_STATUSES);
export const syringeTypeSchema = z.enum(SYRINGE_TYPES);

export const redirectCodeSchema = z.union([
  z.literal(301),
  z.literal(302),
  z.literal(307),
  z.literal(308),
]);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Slug is required")
  .max(120, "Slug must be at most 120 characters")
  .regex(
    SLUG_REGEX,
    "Slug must contain only lowercase letters, numbers, and single hyphens",
  );

export const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_REGEX, "Expected a 24-character MongoDB ObjectId");

export const httpUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .refine(
    (value) => value.startsWith("https://") || value.startsWith("http://"),
    "URL must use http:// or https://",
  );

/**
 * Accepts Date objects or ISO date/datetime strings (e.g. "2026-12-01" or full ISO).
 * Rejects invalid dates cleanly.
 */
export const dateInputSchema = z.preprocess(
  (value) => {
    if (value instanceof Date) return value;
    if (typeof value === "string" && value.trim().length > 0) {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? value : parsed;
    }
    return value;
  },
  z.date(),
);

export const nullableDateSchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined || value === "") return null;
    if (value instanceof Date) return value;
    if (typeof value === "string") {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? value : parsed;
    }
    return value;
  },
  z.date().nullable(),
);

/**
 * Image reference for Cloudinary (or local public/ fallback when Cloudinary is blank).
 * Alt text is mandatory by schema and TypeScript type (techstack §8).
 */
export const imageAssetSchema = z.object({
  publicId: z.string().trim().min(1, "Image publicId or local path is required"),
  alt: z.string().trim().min(1, "Image alt text is required"),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  caption: z.string().trim().optional(),
});
export type ImageAsset = z.infer<typeof imageAssetSchema>;

export const faqItemSchema = z.object({
  question: z.string().trim().min(1, "FAQ question is required"),
  answer: z.string().trim().min(1, "FAQ answer is required"),
});
export type FaqItemInput = z.infer<typeof faqItemSchema>;

/** Normalizes redirect paths so `/foo/` and `/foo` resolve identically. */
export function normalizeRoutePath(rawPath: string): string {
  const trimmed = rawPath.trim();
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (withLeadingSlash.length > 1) {
    return withLeadingSlash.replace(/\/+$/, "");
  }
  return withLeadingSlash;
}

export const internalPathSchema = z
  .string()
  .trim()
  .min(1, "Path is required")
  .refine((value) => value.startsWith("/"), "Path must start with '/'")
  .transform(normalizeRoutePath);
