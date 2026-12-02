import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  POST_TYPES,
  SLUG_REGEX,
  type ContentStatus,
  type FaqItemInput,
  type ImageAsset,
  type PostType,
} from "@/lib/schemas/index";
import { faqItemSubSchema, imageAssetSubSchema } from "@/lib/models/shared";

export interface PostDocument {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  type: PostType;
  dek: string;
  metaDescription?: string;
  keyTakeaways: string[];
  body: string;
  coverImage: ImageAsset | null;
  author: Types.ObjectId | null;
  reviewer: Types.ObjectId | null;
  lastReviewed: Date | null;
  publishedAt: Date | null;
  relatedPeptides: Types.ObjectId[];
  relatedPosts: Types.ObjectId[];
  faqs: FaqItemInput[];
  studies: Types.ObjectId[];
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const postMongooseSchema = new Schema<PostDocument>(
  {
    title: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    type: { type: String, enum: POST_TYPES, required: true },
    dek: { type: String, required: true, trim: true },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    keyTakeaways: { type: [String], default: [] },
    body: { type: String, required: true },
    coverImage: { type: imageAssetSubSchema, default: null },
    author: { type: Schema.Types.ObjectId, ref: "Person", default: null },
    reviewer: { type: Schema.Types.ObjectId, ref: "Person", default: null },
    lastReviewed: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    relatedPeptides: [{ type: Schema.Types.ObjectId, ref: "Peptide" }],
    relatedPosts: [{ type: Schema.Types.ObjectId, ref: "Post" }],
    faqs: { type: [faqItemSubSchema], default: [] },
    studies: [{ type: Schema.Types.ObjectId, ref: "Study" }],
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "draft",
      required: true,
    },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "posts",
    timestamps: true,
  },
);

postMongooseSchema.index({ slug: 1 }, { unique: true });
postMongooseSchema.index({ status: 1, updatedAt: -1 });
postMongooseSchema.index({ type: 1, status: 1, publishedAt: -1 });

export const PostModel: Model<PostDocument> =
  (mongoose.models.Post as Model<PostDocument> | undefined) ??
  mongoose.model<PostDocument>("Post", postMongooseSchema);
