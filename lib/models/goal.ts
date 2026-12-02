import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  SLUG_REGEX,
  type ContentStatus,
  type FaqItemInput,
} from "@/lib/schemas/index";
import { faqItemSubSchema } from "@/lib/models/shared";

export interface GoalDocument {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  intro: string;
  metaDescription?: string;
  peptides: Types.ObjectId[];
  body: string;
  faqs: FaqItemInput[];
  relatedGoals: Types.ObjectId[];
  author: Types.ObjectId | null;
  reviewer: Types.ObjectId | null;
  lastReviewed: Date | null;
  displayOrder: number;
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const goalMongooseSchema = new Schema<GoalDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    intro: { type: String, required: true, trim: true },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    peptides: [{ type: Schema.Types.ObjectId, ref: "Peptide" }],
    body: { type: String, required: true },
    faqs: { type: [faqItemSubSchema], default: [] },
    relatedGoals: [{ type: Schema.Types.ObjectId, ref: "Goal" }],
    author: { type: Schema.Types.ObjectId, ref: "Person", default: null },
    reviewer: { type: Schema.Types.ObjectId, ref: "Person", default: null },
    lastReviewed: { type: Date, default: null },
    displayOrder: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "draft",
      required: true,
    },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "goals",
    timestamps: true,
  },
);

goalMongooseSchema.index({ slug: 1 }, { unique: true });
goalMongooseSchema.index({ status: 1, updatedAt: -1 });
goalMongooseSchema.index({ displayOrder: 1 });

export const GoalModel: Model<GoalDocument> =
  (mongoose.models.Goal as Model<GoalDocument> | undefined) ??
  mongoose.model<GoalDocument>("Goal", goalMongooseSchema);
