import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  SLUG_REGEX,
  type ContentStatus,
  type FaqItemInput,
} from "@/lib/schemas/index";
import { faqItemSubSchema } from "@/lib/models/shared";

export interface ComparisonDocument {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  metaDescription?: string;
  peptideA: Types.ObjectId;
  peptideB: Types.ObjectId;
  verdictSummary: string;
  body: string;
  faqs: FaqItemInput[];
  relatedComparisons: Types.ObjectId[];
  author: Types.ObjectId | null;
  reviewer: Types.ObjectId | null;
  lastReviewed: Date | null;
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const comparisonMongooseSchema = new Schema<ComparisonDocument>(
  {
    title: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
      validate: {
        validator: (value: string) => value.includes("-vs-"),
        message: "Comparison slug must contain '-vs-'",
      },
    },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    peptideA: { type: Schema.Types.ObjectId, ref: "Peptide", required: true },
    peptideB: { type: Schema.Types.ObjectId, ref: "Peptide", required: true },
    verdictSummary: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    faqs: { type: [faqItemSubSchema], default: [] },
    relatedComparisons: [{ type: Schema.Types.ObjectId, ref: "Comparison" }],
    author: { type: Schema.Types.ObjectId, ref: "Person", default: null },
    reviewer: { type: Schema.Types.ObjectId, ref: "Person", default: null },
    lastReviewed: { type: Date, default: null },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "draft",
      required: true,
    },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "comparisons",
    timestamps: true,
  },
);

comparisonMongooseSchema.index({ slug: 1 }, { unique: true });
comparisonMongooseSchema.index({ status: 1, updatedAt: -1 });
comparisonMongooseSchema.index({ peptideA: 1, peptideB: 1 });

export const ComparisonModel: Model<ComparisonDocument> =
  (mongoose.models.Comparison as Model<ComparisonDocument> | undefined) ??
  mongoose.model<ComparisonDocument>("Comparison", comparisonMongooseSchema);
