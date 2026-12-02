import { z } from "zod";
import {
  contentStatusSchema,
  faqItemSchema,
  nullableDateSchema,
  objectIdSchema,
  slugSchema,
} from "@/lib/schemas/common";

const blendBaseFields = {
  name: z.string().trim().min(1, "Blend name is required"),
  slug: slugSchema,
  summary: z.string().trim().min(1, "Summary is required"),
  metaDescription: z.string().trim().max(320).optional(),
  commonVialSizes: z.array(z.string().trim().min(1)).default([]),
  notes: z.string().trim().min(1, "Blend notes (Markdown) are required"),
  faqs: z.array(faqItemSchema).default([]),
  lastReviewed: nullableDateSchema.default(null),
  status: contentStatusSchema.default("draft"),
  sample: z.boolean().default(false),
};

export const blendComponentSchema = z.object({
  peptide: objectIdSchema,
  mg: z.number().positive("Component mg must be positive"),
});

export const blendSeedComponentSchema = z.object({
  peptide: slugSchema,
  mg: z.number().positive("Component mg must be positive"),
});

export const blendSchema = z.object({
  ...blendBaseFields,
  components: z
    .array(blendComponentSchema)
    .min(2, "A blend must contain at least 2 peptides")
    .max(6),
  author: objectIdSchema.nullable().default(null),
  reviewer: objectIdSchema.nullable().default(null),
});

export const blendSeedSchema = z.object({
  ...blendBaseFields,
  components: z
    .array(blendSeedComponentSchema)
    .min(2, "A blend must contain at least 2 peptides")
    .max(6),
  author: slugSchema.nullable().default(null),
  reviewer: slugSchema.nullable().default(null),
});

export type BlendInput = z.infer<typeof blendSchema>;
export type BlendSeedInput = z.infer<typeof blendSeedSchema>;
