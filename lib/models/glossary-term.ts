import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  SLUG_REGEX,
  type ContentStatus,
  type FaqItemInput,
} from "@/lib/schemas/index";
import { faqItemSubSchema } from "@/lib/models/shared";

export interface GlossaryTermDocument {
  _id: Types.ObjectId;
  term: string;
  slug: string;
  aka: string[];
  definition: string;
  metaDescription?: string;
  body: string;
  workedExample?: string;
  related: Types.ObjectId[];
  faqs: FaqItemInput[];
  author: Types.ObjectId | null;
  reviewer: Types.ObjectId | null;
  lastReviewed: Date | null;
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const glossaryTermMongooseSchema = new Schema<GlossaryTermDocument>(
  {
    term: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    aka: { type: [String], default: [] },
    definition: { type: String, required: true, trim: true },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    body: { type: String, required: true },
    workedExample: { type: String },
    related: [{ type: Schema.Types.ObjectId, ref: "GlossaryTerm" }],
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
    sample: { type: Boolean, default: false },
  },
  {
    collection: "glossaryTerms",
    timestamps: true,
  },
);

glossaryTermMongooseSchema.index({ slug: 1 }, { unique: true });
glossaryTermMongooseSchema.index({ status: 1, updatedAt: -1 });

export const GlossaryTermModel: Model<GlossaryTermDocument> =
  (mongoose.models.GlossaryTerm as Model<GlossaryTermDocument> | undefined) ??
  mongoose.model<GlossaryTermDocument>(
    "GlossaryTerm",
    glossaryTermMongooseSchema,
  );
