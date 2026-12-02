import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  LEGAL_STATUSES,
  SLUG_REGEX,
  type ContentStatus,
  type CountryNote,
  type LegalStatus,
  type RegulatoryChangeLogItem,
} from "@/lib/schemas/index";

export interface RegulatoryEntryDocument {
  _id: Types.ObjectId;
  peptide: Types.ObjectId;
  slug: string;
  legalStatus: LegalStatus;
  fdaStatus: string;
  approvedBrands: string[];
  compounding503A: string;
  compounding503B: string;
  compoundingSummary: string;
  rxRequired: boolean;
  wadaStatus: string;
  countryNotes: CountryNote[];
  sourceUrl: string;
  sourceTitle?: string;
  checkedDate: Date;
  changeLog: RegulatoryChangeLogItem[];
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const changeLogSubSchema = new Schema<RegulatoryChangeLogItem>(
  {
    date: { type: Date, required: true },
    field: { type: String, required: true, trim: true },
    from: { type: String, required: true, trim: true },
    to: { type: String, required: true, trim: true },
    sourceUrl: { type: String, required: true, trim: true },
    summary: { type: String, trim: true },
  },
  { _id: false },
);

const countryNoteSubSchema = new Schema<CountryNote>(
  {
    region: { type: String, required: true, trim: true },
    note: { type: String, required: true, trim: true },
    sourceUrl: { type: String, trim: true },
  },
  { _id: false },
);

const regulatoryEntryMongooseSchema = new Schema<RegulatoryEntryDocument>(
  {
    peptide: { type: Schema.Types.ObjectId, ref: "Peptide", required: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    legalStatus: {
      type: String,
      enum: LEGAL_STATUSES,
      required: true,
    },
    fdaStatus: { type: String, required: true, trim: true },
    approvedBrands: { type: [String], default: [] },
    compounding503A: { type: String, required: true, trim: true },
    compounding503B: { type: String, required: true, trim: true },
    compoundingSummary: { type: String, required: true, trim: true },
    rxRequired: { type: Boolean, required: true },
    wadaStatus: { type: String, required: true, trim: true },
    countryNotes: { type: [countryNoteSubSchema], default: [] },
    sourceUrl: { type: String, required: true, trim: true },
    sourceTitle: { type: String, trim: true },
    checkedDate: { type: Date, required: true },
    changeLog: { type: [changeLogSubSchema], default: [] },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "draft",
      required: true,
    },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "regulatoryEntries",
    timestamps: true,
  },
);

regulatoryEntryMongooseSchema.index({ slug: 1 }, { unique: true });
regulatoryEntryMongooseSchema.index({ peptide: 1 }, { unique: true });
regulatoryEntryMongooseSchema.index({ status: 1, updatedAt: -1 });
regulatoryEntryMongooseSchema.index({ legalStatus: 1 });

export const RegulatoryEntryModel: Model<RegulatoryEntryDocument> =
  (mongoose.models.RegulatoryEntry as
    | Model<RegulatoryEntryDocument>
    | undefined) ??
  mongoose.model<RegulatoryEntryDocument>(
    "RegulatoryEntry",
    regulatoryEntryMongooseSchema,
  );
