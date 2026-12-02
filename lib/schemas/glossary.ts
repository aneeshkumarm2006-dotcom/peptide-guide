import { z } from "zod";
import {
  contentStatusSchema,
  faqItemSchema,
  nullableDateSchema,
  objectIdSchema,
  slugSchema,
} from "@/lib/schemas/common";

const glossaryBaseFields = {
  term: z.string().trim().min(1, "Glossary term is required"),
  slug: slugSchema,
  aka: z.array(z.string().trim().min(1)).default([]),
  definition: z.string().trim().min(1, "One-sentence definition is required"),
  metaDescription: z.string().trim().max(320).optional(),
  body: z.string().trim().min(1, "Expanded Markdown body is required"),
  workedExample: z.string().trim().optional(),
  faqs: z.array(faqItemSchema).default([]),
  lastReviewed: nullableDateSchema.default(null),
  status: contentStatusSchema.default("draft"),
  sample: z.boolean().default(false),
};

export const glossaryTermSchema = z.object({
  ...glossaryBaseFields,
  related: z.array(objectIdSchema).default([]),
  author: objectIdSchema.nullable().default(null),
  reviewer: objectIdSchema.nullable().default(null),
});

export const glossaryTermSeedSchema = z.object({
  ...glossaryBaseFields,
  related: z.array(slugSchema).default([]),
  author: slugSchema.nullable().default(null),
  reviewer: slugSchema.nullable().default(null),
});

export type GlossaryTermInput = z.infer<typeof glossaryTermSchema>;
export type GlossaryTermSeedInput = z.infer<typeof glossaryTermSeedSchema>;
