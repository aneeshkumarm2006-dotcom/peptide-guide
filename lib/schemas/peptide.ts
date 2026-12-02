import { z } from "zod";
import {
  INTERACTION_SEVERITIES,
  SIDE_EFFECT_SEVERITIES,
  contentStatusSchema,
  evidenceGradeSchema,
  faqItemSchema,
  httpUrlSchema,
  legalStatusSchema,
  nullableDateSchema,
  objectIdSchema,
  slugSchema,
  syringeTypeSchema,
} from "@/lib/schemas/common";

export const labelDoseSchema = z.object({
  indication: z.string().trim().min(1),
  dose: z.string().trim().min(1),
  schedule: z.string().trim().min(1),
  route: z.string().trim().min(1),
  citation: z.string().trim().min(1),
  sourceUrl: httpUrlSchema.optional(),
});
export type LabelDose = z.infer<typeof labelDoseSchema>;

export const studyDoseRangeSchema = z.object({
  context: z.string().trim().min(1),
  doseRange: z.string().trim().min(1),
  frequency: z.string().trim().min(1),
  route: z.string().trim().min(1),
  citation: z.string().trim().min(1),
  pmid: z.string().trim().optional(),
  doi: z.string().trim().optional(),
});
export type StudyDoseRange = z.infer<typeof studyDoseRangeSchema>;

export const sideEffectSchema = z.object({
  name: z.string().trim().min(1),
  frequency: z.string().trim().optional(),
  severity: z.enum(SIDE_EFFECT_SEVERITIES).optional(),
  notes: z.string().trim().optional(),
});
export type SideEffectItem = z.infer<typeof sideEffectSchema>;

export const interactionSchema = z.object({
  substance: z.string().trim().min(1),
  severity: z.enum(INTERACTION_SEVERITIES),
  mechanism: z.string().trim().min(1),
  citation: z.string().trim().optional(),
});
export type InteractionItem = z.infer<typeof interactionSchema>;

export const priceRangeSchema = z
  .object({
    channel: z.string().trim().min(1),
    lowUsd: z.number().nonnegative(),
    highUsd: z.number().nonnegative(),
    unit: z.string().trim().min(1),
    notes: z.string().trim().optional(),
  })
  .refine((item) => item.highUsd >= item.lowUsd, {
    message: "highUsd must be greater than or equal to lowUsd",
    path: ["highUsd"],
  });
export type PriceRange = z.infer<typeof priceRangeSchema>;

export const reconstitutionPresetSchema = z.object({
  vialMg: z.number().positive(),
  waterMl: z.number().positive(),
  targetDoseMcg: z.number().positive(),
  syringeType: syringeTypeSchema.default("U-100"),
  notes: z.string().trim().optional(),
});
export type ReconstitutionPreset = z.infer<typeof reconstitutionPresetSchema>;

const peptideBaseFields = {
  name: z.string().trim().min(1, "Peptide name is required"),
  slug: slugSchema,
  aliases: z.array(z.string().trim().min(1)).default([]),
  category: z.string().trim().min(1, "Category is required"),
  isPeptide: z.boolean().default(true),
  chemicalClass: z.string().trim().optional(),
  summary: z.string().trim().min(1, "Summary is required"),
  metaDescription: z.string().trim().max(320).optional(),
  keyTakeaways: z.array(z.string().trim().min(1)).default([]),
  mechanism: z.string().trim().min(1, "Mechanism is required"),
  body: z.string().trim().min(1, "Markdown body is required"),
  evidenceGrade: evidenceGradeSchema,
  evidenceSummary: z.string().trim().optional(),
  routes: z.array(z.string().trim().min(1)).min(1, "At least one route is required"),
  halfLife: z.string().trim().min(1, "Half-life is required"),
  storageDry: z.string().trim().min(1, "Dry storage instructions are required"),
  storageMixed: z.string().trim().min(1, "Mixed storage instructions are required"),
  wadaStatus: z.string().trim().min(1, "WADA status is required"),
  rxRequired: z.boolean().default(false),
  reconstitutionPreset: reconstitutionPresetSchema.nullable().optional().default(null),
  labelDoses: z.array(labelDoseSchema).default([]),
  studyDoseRanges: z.array(studyDoseRangeSchema).default([]),
  sideEffects: z.array(sideEffectSchema).default([]),
  contraindications: z.array(z.string().trim().min(1)).default([]),
  interactions: z.array(interactionSchema).default([]),
  legalStatus: legalStatusSchema,
  priceRanges: z.array(priceRangeSchema).default([]),
  priceCheckedDate: nullableDateSchema.default(null),
  legalAccessSummary: z.string().trim().optional(),
  faqs: z.array(faqItemSchema).default([]),
  lastReviewed: nullableDateSchema.default(null),
  status: contentStatusSchema.default("draft"),
  popularRank: z.number().int().positive().nullable().optional().default(null),
  sample: z.boolean().default(false),
};

/** Stored / admin-form schema using MongoDB ObjectId references. */
export const peptideSchema = z
  .object({
    ...peptideBaseFields,
    regulatoryEntry: objectIdSchema.nullable().default(null),
    goals: z.array(objectIdSchema).default([]),
    relatedPeptides: z.array(objectIdSchema).default([]),
    studies: z.array(objectIdSchema).default([]),
    author: objectIdSchema.nullable().default(null),
    reviewer: objectIdSchema.nullable().default(null),
  })
  .superRefine((data, ctx) => {
    if (data.priceRanges.length > 0 && !data.priceCheckedDate) {
      ctx.addIssue({
        code: "custom",
        path: ["priceCheckedDate"],
        message: "priceCheckedDate is required whenever priceRanges are provided",
      });
    }
  });

/** Seed-file schema where cross-document links use slugs instead of ObjectIds. */
export const peptideSeedSchema = z
  .object({
    ...peptideBaseFields,
    regulatoryEntry: slugSchema.nullable().default(null),
    goals: z.array(slugSchema).default([]),
    relatedPeptides: z.array(slugSchema).default([]),
    studies: z.array(slugSchema).default([]),
    author: slugSchema.nullable().default(null),
    reviewer: slugSchema.nullable().default(null),
  })
  .superRefine((data, ctx) => {
    if (data.priceRanges.length > 0 && !data.priceCheckedDate) {
      ctx.addIssue({
        code: "custom",
        path: ["priceCheckedDate"],
        message: "priceCheckedDate is required whenever priceRanges are provided",
      });
    }
  });

export type PeptideInput = z.infer<typeof peptideSchema>;
export type PeptideSeedInput = z.infer<typeof peptideSeedSchema>;
