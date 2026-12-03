import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  BLEND_MAX_COMPONENTS,
  BLEND_MIN_COMPONENTS,
  CONTENT_STATUSES,
  SLUG_REGEX,
  type ContentStatus,
  type FaqItemInput,
} from "@/lib/schemas/index";
import { faqItemSubSchema } from "@/lib/models/shared";

export interface BlendComponentDocument {
  peptide: Types.ObjectId;
  mg: number;
}

export interface BlendDocument {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  summary: string;
  metaDescription?: string;
  components: BlendComponentDocument[];
  commonVialSizes: string[];
  notes: string;
  combinationEvidence?: string;
  studies: Types.ObjectId[];
  faqs: FaqItemInput[];
  author: Types.ObjectId | null;
  reviewer: Types.ObjectId | null;
  lastReviewed: Date | null;
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const blendComponentSubSchema = new Schema<BlendComponentDocument>(
  {
    peptide: { type: Schema.Types.ObjectId, ref: "Peptide", required: true },
    mg: { type: Number, required: true, min: 0.001 },
  },
  { _id: false },
);

const blendMongooseSchema = new Schema<BlendDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    summary: { type: String, required: true, trim: true },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    components: {
      type: [blendComponentSubSchema],
      required: true,
      validate: {
        validator: (value: BlendComponentDocument[]) =>
          value.length >= BLEND_MIN_COMPONENTS &&
          value.length <= BLEND_MAX_COMPONENTS,
        message: "A blend must contain 2 to 4 peptide components",
      },
    },
    commonVialSizes: { type: [String], default: [] },
    notes: { type: String, required: true },
    combinationEvidence: { type: String, trim: true },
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
    sample: { type: Boolean, default: false },
  },
  {
    collection: "blends",
    timestamps: true,
  },
);

blendMongooseSchema.index({ slug: 1 }, { unique: true });
blendMongooseSchema.index({ status: 1, updatedAt: -1 });

export const BlendModel: Model<BlendDocument> =
  (mongoose.models.Blend as Model<BlendDocument> | undefined) ??
  mongoose.model<BlendDocument>("Blend", blendMongooseSchema);
