import { z } from "zod";
import {
  contentStatusSchema,
  faqItemSchema,
  nullableDateSchema,
  objectIdSchema,
  slugSchema,
} from "@/lib/schemas/common";

export const COMPARISON_MIN_WORDS = 600;

const comparisonBaseFields = {
  title: z.string().trim().min(1, "Comparison title is required"),
  slug: slugSchema.refine(
    (value) => value.includes("-vs-"),
    "Comparison slug must follow the {a}-vs-{b} pattern",
  ),
  metaDescription: z.string().trim().max(320).optional(),
  verdictSummary: z
    .string()
    .trim()
    .min(1, "Direct-answer verdict summary is required"),
  body: z.string().trim().min(1, "Comparison Markdown body is required"),
  faqs: z.array(faqItemSchema).default([]),
  lastReviewed: nullableDateSchema.default(null),
  status: contentStatusSchema.default("draft"),
  sample: z.boolean().default(false),
};

export const comparisonSchema = z
  .object({
    ...comparisonBaseFields,
    peptideA: objectIdSchema,
    peptideB: objectIdSchema,
    relatedComparisons: z.array(objectIdSchema).default([]),
    author: objectIdSchema.nullable().default(null),
    reviewer: objectIdSchema.nullable().default(null),
  })
  .refine((data) => data.peptideA !== data.peptideB, {
    message: "peptideA and peptideB must reference different peptides",
    path: ["peptideB"],
  });

export const comparisonSeedSchema = z
  .object({
    ...comparisonBaseFields,
    peptideA: slugSchema,
    peptideB: slugSchema,
    relatedComparisons: z.array(slugSchema).default([]),
    author: slugSchema.nullable().default(null),
    reviewer: slugSchema.nullable().default(null),
  })
  .refine((data) => data.peptideA !== data.peptideB, {
    message: "peptideA and peptideB must reference different peptides",
    path: ["peptideB"],
  });

export type ComparisonInput = z.infer<typeof comparisonSchema>;
export type ComparisonSeedInput = z.infer<typeof comparisonSeedSchema>;
