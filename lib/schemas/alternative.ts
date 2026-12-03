import { z } from "zod";
import {
  contentStatusSchema,
  nullableDateSchema,
  objectIdSchema,
  slugSchema,
} from "@/lib/schemas/common";

/**
 * Written copy for `/peptides/{slug}/alternatives`. The list of alternatives
 * comes from goal overlap in the database; this document holds the prose around
 * it. The page publishes only when the published prose reaches
 * `ALTERNATIVES_MIN_WORDS`.
 */
export const ALTERNATIVES_MIN_WORDS = 300;

const alternativeBaseFields = {
  metaDescription: z.string().trim().max(320).optional(),
  body: z.string().trim().min(1, "Alternatives body is required"),
  lastReviewed: nullableDateSchema.default(null),
  status: contentStatusSchema.default("draft"),
  sample: z.boolean().default(false),
};

/** Stored / admin-form schema using a MongoDB ObjectId for the peptide. */
export const alternativeSchema = z.object({
  ...alternativeBaseFields,
  peptide: objectIdSchema,
});

/** Seed-file schema where the peptide is referenced by slug. */
export const alternativeSeedSchema = z.object({
  ...alternativeBaseFields,
  peptide: slugSchema,
});

export type AlternativeInput = z.infer<typeof alternativeSchema>;
export type AlternativeSeedInput = z.infer<typeof alternativeSeedSchema>;
