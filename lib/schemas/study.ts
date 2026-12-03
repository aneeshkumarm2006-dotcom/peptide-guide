import { z } from "zod";
import {
  DOI_REGEX,
  PMID_REGEX,
  httpUrlSchema,
  objectIdSchema,
  slugSchema,
  studyTypeSchema,
} from "@/lib/schemas/common";

const studyBaseFields = {
  title: z.string().trim().min(1, "Study title is required"),
  slug: slugSchema,
  shortName: z.string().trim().optional(),
  authors: z.string().trim().optional(),
  journal: z.string().trim().optional(),
  year: z.number().int().min(1900).max(2100),
  type: studyTypeSchema,
  sampleSize: z.string().trim().min(1, "Sample size (n) is required"),
  finding: z.string().trim().min(1, "Primary finding is required"),
  pmid: z
    .string()
    .trim()
    .regex(PMID_REGEX, "PMID must contain digits only")
    .nullable()
    .optional()
    .default(null),
  doi: z
    .string()
    .trim()
    .regex(DOI_REGEX, "DOI must start with 10.<prefix>/<suffix>")
    .nullable()
    .optional()
    .default(null),
  url: httpUrlSchema.optional(),
  /**
   * Plain-English write-up of the study (Markdown). `/research/{slug}` publishes
   * only for a study that has one.
   */
  summary: z.string().trim().optional(),
  /** Page headline for the write-up; the study title is used when blank. */
  summaryHeadline: z.string().trim().max(160).optional(),
  summaryMetaDescription: z.string().trim().max(320).optional(),
  sample: z.boolean().default(false),
};

export const studySchema = z.object({
  ...studyBaseFields,
  peptides: z.array(objectIdSchema).default([]),
});

export const studySeedSchema = z.object({
  ...studyBaseFields,
  peptides: z.array(slugSchema).default([]),
});

export type StudyInput = z.infer<typeof studySchema>;
export type StudySeedInput = z.infer<typeof studySeedSchema>;
