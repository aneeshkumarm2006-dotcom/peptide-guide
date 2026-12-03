import { z } from "zod";
import {
  contentStatusSchema,
  faqItemSchema,
  slugSchema,
} from "@/lib/schemas/common";

export const PAGE_CATEGORIES = ["trust", "legal", "utility"] as const;
export type PageCategory = (typeof PAGE_CATEGORIES)[number];
export const pageCategorySchema = z.enum(PAGE_CATEGORIES);

export const sitePageSchema = z.object({
  title: z.string().trim().min(1, "Page title is required"),
  slug: slugSchema,
  eyebrow: z.string().trim().max(80).optional(),
  subtitle: z.string().trim().min(1, "Page subtitle is required"),
  metaDescription: z.string().trim().max(320).optional(),
  category: pageCategorySchema.default("trust"),
  body: z.string().trim().min(1, "Page body is required"),
  faqs: z.array(faqItemSchema).default([]),
  /**
   * Internal editorial/legal review flag (e.g. "Draft pending legal review").
   * Visible in /admin and seed front matter only; never rendered on public pages.
   */
  legalReviewStatus: z.string().trim().max(160).nullable().optional().default(null),
  status: contentStatusSchema.default("published"),
  sample: z.boolean().default(false),
});

export const sitePageSeedSchema = sitePageSchema;

export type SitePageInput = z.infer<typeof sitePageSchema>;
export type SitePageSeedInput = z.infer<typeof sitePageSeedSchema>;
