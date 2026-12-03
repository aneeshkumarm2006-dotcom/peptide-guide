import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  EVIDENCE_GRADES,
  INTERACTION_SEVERITIES,
  LEGAL_STATUSES,
  SIDE_EFFECT_SEVERITIES,
  SLUG_REGEX,
  SYRINGE_TYPES,
  type ContentStatus,
  type EvidenceGrade,
  type InteractionItem,
  type LabelDose,
  type LegalStatus,
  type PriceRange,
  type ReconstitutionPreset,
  type SideEffectItem,
  type StudyDoseRange,
  type FaqItemInput,
  type HalfLifeData,
  type MixedShelfLife,
  type PerVialNote,
} from "@/lib/schemas/index";
import { faqItemSubSchema } from "@/lib/models/shared";

export interface PeptideDocument {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  aliases: string[];
  category: string;
  isPeptide: boolean;
  chemicalClass?: string;
  summary: string;
  metaDescription?: string;
  keyTakeaways: string[];
  mechanism: string;
  body: string;
  evidenceGrade: EvidenceGrade;
  evidenceSummary?: string;
  routes: string[];
  halfLife: string;
  storageDry: string;
  storageMixed: string;
  wadaStatus: string;
  rxRequired: boolean;
  reconstitutionPreset: ReconstitutionPreset | null;
  labelDoses: LabelDose[];
  studyDoseRanges: StudyDoseRange[];
  sideEffects: SideEffectItem[];
  contraindications: string[];
  interactions: InteractionItem[];
  legalStatus: LegalStatus;
  regulatoryEntry: Types.ObjectId | null;
  priceRanges: PriceRange[];
  priceCheckedDate: Date | null;
  costNotes?: string;
  costMetaDescription?: string;
  halfLifeData: HalfLifeData | null;
  mixedShelfLife: MixedShelfLife[];
  perVialNotes: PerVialNote[];
  legalAccessSummary?: string;
  goals: Types.ObjectId[];
  relatedPeptides: Types.ObjectId[];
  studies: Types.ObjectId[];
  faqs: FaqItemInput[];
  author: Types.ObjectId | null;
  reviewer: Types.ObjectId | null;
  lastReviewed: Date | null;
  status: ContentStatus;
  popularRank: number | null;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const labelDoseSubSchema = new Schema(
  {
    indication: { type: String, required: true, trim: true },
    dose: { type: String, required: true, trim: true },
    schedule: { type: String, required: true, trim: true },
    route: { type: String, required: true, trim: true },
    citation: { type: String, required: true, trim: true },
    sourceUrl: { type: String, trim: true },
  },
  { _id: false },
);

const studyDoseRangeSubSchema = new Schema(
  {
    context: { type: String, required: true, trim: true },
    doseRange: { type: String, required: true, trim: true },
    frequency: { type: String, required: true, trim: true },
    route: { type: String, required: true, trim: true },
    citation: { type: String, required: true, trim: true },
    pmid: { type: String, trim: true },
    doi: { type: String, trim: true },
  },
  { _id: false },
);

const sideEffectSubSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    frequency: { type: String, trim: true },
    severity: { type: String, enum: SIDE_EFFECT_SEVERITIES },
    notes: { type: String, trim: true },
  },
  { _id: false },
);

const interactionSubSchema = new Schema(
  {
    substance: { type: String, required: true, trim: true },
    severity: { type: String, enum: INTERACTION_SEVERITIES, required: true },
    mechanism: { type: String, required: true, trim: true },
    citation: { type: String, trim: true },
  },
  { _id: false },
);

const priceRangeSubSchema = new Schema(
  {
    channel: { type: String, required: true, trim: true },
    lowUsd: { type: Number, required: true, min: 0 },
    highUsd: { type: Number, required: true, min: 0 },
    unit: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    sourceUrl: { type: String, trim: true },
    sourceLabel: { type: String, trim: true },
  },
  { _id: false },
);

const halfLifeDataSubSchema = new Schema(
  {
    hours: { type: Number, required: true, min: 0.0001, max: 100000 },
    citation: { type: String, required: true, trim: true },
    sourceUrl: { type: String, trim: true },
    pmid: { type: String, trim: true },
    doi: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  { _id: false },
);

const mixedShelfLifeSubSchema = new Schema(
  {
    condition: { type: String, required: true, trim: true },
    days: { type: Number, required: true, min: 0.0001, max: 3650 },
    citation: { type: String, required: true, trim: true },
    sourceUrl: { type: String, trim: true },
    pmid: { type: String, trim: true },
    doi: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  { _id: false },
);

const perVialNoteSubSchema = new Schema(
  {
    vialMg: { type: Number, required: true, min: 0.001 },
    waterMl: { type: Number, min: 0.01 },
    targetDoseMcg: { type: Number, min: 0.01 },
    syringeType: { type: String, enum: SYRINGE_TYPES },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    notes: { type: String, trim: true, default: "" },
    status: { type: String, enum: CONTENT_STATUSES, default: "draft" },
  },
  { _id: false },
);

const reconstitutionPresetSubSchema = new Schema(
  {
    vialMg: { type: Number, required: true, min: 0.001 },
    waterMl: { type: Number, required: true, min: 0.01 },
    targetDoseMcg: { type: Number, required: true, min: 0.01 },
    syringeType: { type: String, enum: SYRINGE_TYPES, default: "U-100" },
    notes: { type: String, trim: true },
  },
  { _id: false },
);

const peptideMongooseSchema = new Schema<PeptideDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    aliases: { type: [String], default: [] },
    category: { type: String, required: true, trim: true },
    isPeptide: { type: Boolean, required: true, default: true },
    chemicalClass: { type: String, trim: true },
    summary: { type: String, required: true, trim: true },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    keyTakeaways: { type: [String], default: [] },
    mechanism: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    evidenceGrade: {
      type: String,
      enum: EVIDENCE_GRADES,
      required: true,
    },
    evidenceSummary: { type: String, trim: true },
    routes: {
      type: [String],
      required: true,
      validate: {
        validator: (value: string[]) => value.length > 0,
        message: "At least one route is required",
      },
    },
    halfLife: { type: String, required: true, trim: true },
    storageDry: { type: String, required: true, trim: true },
    storageMixed: { type: String, required: true, trim: true },
    wadaStatus: { type: String, required: true, trim: true },
    rxRequired: { type: Boolean, default: false },
    reconstitutionPreset: {
      type: reconstitutionPresetSubSchema,
      default: null,
    },
    labelDoses: { type: [labelDoseSubSchema], default: [] },
    studyDoseRanges: { type: [studyDoseRangeSubSchema], default: [] },
    sideEffects: { type: [sideEffectSubSchema], default: [] },
    contraindications: { type: [String], default: [] },
    interactions: { type: [interactionSubSchema], default: [] },
    legalStatus: {
      type: String,
      enum: LEGAL_STATUSES,
      required: true,
    },
    regulatoryEntry: {
      type: Schema.Types.ObjectId,
      ref: "RegulatoryEntry",
      default: null,
    },
    priceRanges: { type: [priceRangeSubSchema], default: [] },
    priceCheckedDate: { type: Date, default: null },
    costNotes: { type: String, trim: true },
    costMetaDescription: { type: String, trim: true, maxlength: 320 },
    halfLifeData: { type: halfLifeDataSubSchema, default: null },
    mixedShelfLife: { type: [mixedShelfLifeSubSchema], default: [] },
    perVialNotes: { type: [perVialNoteSubSchema], default: [] },
    legalAccessSummary: { type: String, trim: true },
    goals: [{ type: Schema.Types.ObjectId, ref: "Goal" }],
    relatedPeptides: [{ type: Schema.Types.ObjectId, ref: "Peptide" }],
    studies: [{ type: Schema.Types.ObjectId, ref: "Study" }],
    faqs: { type: [faqItemSubSchema], default: [] },
    author: { type: Schema.Types.ObjectId, ref: "Person", default: null },
    reviewer: { type: Schema.Types.ObjectId, ref: "Person", default: null },
    lastReviewed: { type: Date, default: null },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "draft",
      required: true,
    },
    popularRank: { type: Number, default: null },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "peptides",
    timestamps: true,
  },
);

peptideMongooseSchema.index({ slug: 1 }, { unique: true });
peptideMongooseSchema.index({ status: 1, updatedAt: -1 });
peptideMongooseSchema.index({ evidenceGrade: 1, legalStatus: 1 });
peptideMongooseSchema.index({ category: 1 });

export const PeptideModel: Model<PeptideDocument> =
  (mongoose.models.Peptide as Model<PeptideDocument> | undefined) ??
  mongoose.model<PeptideDocument>("Peptide", peptideMongooseSchema);
