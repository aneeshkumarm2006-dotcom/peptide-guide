import mongoose, { Schema, type Model, type Types } from "mongoose";
import { CONTENT_STATUSES, type ContentStatus } from "@/lib/schemas/index";

export interface AlternativeDocument {
  _id: Types.ObjectId;
  peptide: Types.ObjectId;
  metaDescription?: string;
  body: string;
  lastReviewed: Date | null;
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const alternativeMongooseSchema = new Schema<AlternativeDocument>(
  {
    peptide: { type: Schema.Types.ObjectId, ref: "Peptide", required: true },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    body: { type: String, required: true },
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
    collection: "alternatives",
    timestamps: true,
  },
);

alternativeMongooseSchema.index({ peptide: 1 }, { unique: true });
alternativeMongooseSchema.index({ status: 1, updatedAt: -1 });

export const AlternativeModel: Model<AlternativeDocument> =
  (mongoose.models.Alternative as Model<AlternativeDocument> | undefined) ??
  mongoose.model<AlternativeDocument>("Alternative", alternativeMongooseSchema);
