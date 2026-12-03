import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  DOI_REGEX,
  PMID_REGEX,
  SLUG_REGEX,
  STUDY_TYPES,
  type StudyType,
} from "@/lib/schemas/index";

export interface StudyDocument {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  shortName?: string;
  authors?: string;
  journal?: string;
  year: number;
  type: StudyType;
  sampleSize: string;
  finding: string;
  pmid: string | null;
  doi: string | null;
  url?: string;
  summary?: string;
  summaryHeadline?: string;
  summaryMetaDescription?: string;
  peptides: Types.ObjectId[];
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const studyMongooseSchema = new Schema<StudyDocument>(
  {
    title: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    shortName: { type: String, trim: true },
    authors: { type: String, trim: true },
    journal: { type: String, trim: true },
    year: { type: Number, required: true, min: 1900, max: 2100 },
    type: { type: String, enum: STUDY_TYPES, required: true },
    sampleSize: { type: String, required: true, trim: true },
    finding: { type: String, required: true, trim: true },
    pmid: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (value: string | null) =>
          value === null || PMID_REGEX.test(value),
        message: "PMID must contain digits only",
      },
    },
    doi: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (value: string | null) =>
          value === null || DOI_REGEX.test(value),
        message: "DOI must start with 10.<prefix>/<suffix>",
      },
    },
    url: { type: String, trim: true },
    summary: { type: String, trim: true },
    summaryHeadline: { type: String, trim: true },
    summaryMetaDescription: { type: String, trim: true },
    peptides: [{ type: Schema.Types.ObjectId, ref: "Peptide" }],
    sample: { type: Boolean, default: false },
  },
  {
    collection: "studies",
    timestamps: true,
  },
);

studyMongooseSchema.index({ slug: 1 }, { unique: true });
studyMongooseSchema.index(
  { pmid: 1 },
  {
    unique: true,
    partialFilterExpression: { pmid: { $type: "string" } },
  },
);
studyMongooseSchema.index(
  { doi: 1 },
  {
    unique: true,
    partialFilterExpression: { doi: { $type: "string" } },
  },
);
studyMongooseSchema.index({ peptides: 1 });

export const StudyModel: Model<StudyDocument> =
  (mongoose.models.Study as Model<StudyDocument> | undefined) ??
  mongoose.model<StudyDocument>("Study", studyMongooseSchema);
