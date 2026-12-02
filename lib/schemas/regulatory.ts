import { z } from "zod";
import {
  contentStatusSchema,
  dateInputSchema,
  httpUrlSchema,
  legalStatusSchema,
  objectIdSchema,
  slugSchema,
} from "@/lib/schemas/common";

export const regulatoryChangeLogSchema = z.object({
  date: dateInputSchema,
  field: z.string().trim().min(1, "Changed field name is required"),
  from: z.string().trim().min(1, "Previous value is required"),
  to: z.string().trim().min(1, "New value is required"),
  sourceUrl: httpUrlSchema,
  summary: z.string().trim().optional(),
});
export type RegulatoryChangeLogItem = z.infer<typeof regulatoryChangeLogSchema>;

export const countryNoteSchema = z.object({
  region: z.string().trim().min(1),
  note: z.string().trim().min(1),
  sourceUrl: httpUrlSchema.optional(),
});
export type CountryNote = z.infer<typeof countryNoteSchema>;

const regulatoryBaseFields = {
  slug: slugSchema,
  legalStatus: legalStatusSchema,
  fdaStatus: z.string().trim().min(1, "Regulatory status detail is required"),
  approvedBrands: z.array(z.string().trim().min(1)).default([]),
  compounding503A: z.string().trim().min(1, "503A status detail is required"),
  compounding503B: z.string().trim().min(1, "503B status detail is required"),
  compoundingSummary: z
    .string()
    .trim()
    .min(1, "Neutral compounding summary for the public tracker is required"),
  rxRequired: z.boolean(),
  wadaStatus: z.string().trim().min(1, "WADA status is required"),
  countryNotes: z.array(countryNoteSchema).default([]),
  sourceUrl: httpUrlSchema,
  sourceTitle: z.string().trim().optional(),
  checkedDate: dateInputSchema,
  changeLog: z.array(regulatoryChangeLogSchema).default([]),
  status: contentStatusSchema.default("draft"),
  sample: z.boolean().default(false),
};

export const regulatoryEntrySchema = z.object({
  ...regulatoryBaseFields,
  peptide: objectIdSchema,
});

export const regulatoryEntrySeedSchema = z.object({
  ...regulatoryBaseFields,
  peptide: slugSchema,
});

export type RegulatoryEntryInput = z.infer<typeof regulatoryEntrySchema>;
export type RegulatoryEntrySeedInput = z.infer<typeof regulatoryEntrySeedSchema>;
