import { z } from "zod";
import {
  contentStatusSchema,
  faqItemSchema,
  nullableDateSchema,
  objectIdSchema,
  slugSchema,
} from "@/lib/schemas/common";

/**
 * A blend holds 2 to 4 peptides. Four is the most `calculateBlend` accepts
 * (`MAX_BLEND_PEPTIDES` in `lib/calc/blend.ts`), so the schema stops there too.
 */
export const BLEND_MIN_COMPONENTS = 2;
export const BLEND_MAX_COMPONENTS = 4;

const blendBaseFields = {
  name: z.string().trim().min(1, "Blend name is required"),
  slug: slugSchema,
  summary: z.string().trim().min(1, "Summary is required"),
  metaDescription: z.string().trim().max(320).optional(),
  commonVialSizes: z.array(z.string().trim().min(1)).default([]),
  notes: z.string().trim().min(1, "Blend notes (Markdown) are required"),
  /**
   * What is known about the combination itself, as plain text. Leave empty
   * when no study has tested it: the page then says so.
   */
  combinationEvidence: z.string().trim().optional(),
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
    .min(BLEND_MIN_COMPONENTS, "A blend must contain at least 2 peptides")
    .max(BLEND_MAX_COMPONENTS, "A blend can contain at most 4 peptides"),
  /** Studies that tested the combination itself, not its single ingredients. */
  studies: z.array(objectIdSchema).default([]),
  author: objectIdSchema.nullable().default(null),
  reviewer: objectIdSchema.nullable().default(null),
});

export const blendSeedSchema = z.object({
  ...blendBaseFields,
  components: z
    .array(blendSeedComponentSchema)
    .min(BLEND_MIN_COMPONENTS, "A blend must contain at least 2 peptides")
    .max(BLEND_MAX_COMPONENTS, "A blend can contain at most 4 peptides"),
  studies: z.array(slugSchema).default([]),
  author: slugSchema.nullable().default(null),
  reviewer: slugSchema.nullable().default(null),
});

export type BlendInput = z.infer<typeof blendSchema>;
export type BlendSeedInput = z.infer<typeof blendSeedSchema>;
