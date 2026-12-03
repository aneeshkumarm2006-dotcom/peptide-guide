import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  PAGE_CATEGORIES,
  SLUG_REGEX,
  type ContentStatus,
  type FaqItemInput,
  type PageCategory,
} from "@/lib/schemas/index";
import { faqItemSubSchema } from "@/lib/models/shared";

export interface SitePageDocument {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  eyebrow?: string;
  subtitle: string;
  metaDescription?: string;
  category: PageCategory;
  body: string;
  faqs: FaqItemInput[];
  legalReviewStatus: string | null;
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const sitePageMongooseSchema = new Schema<SitePageDocument>(
  {
    title: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    eyebrow: { type: String, trim: true, maxlength: 80 },
    subtitle: { type: String, required: true, trim: true },
    metaDescription: { type: String, trim: true, maxlength: 320 },
    category: {
      type: String,
      enum: PAGE_CATEGORIES,
      default: "trust",
      required: true,
    },
    body: { type: String, required: true },
    faqs: { type: [faqItemSubSchema], default: [] },
    legalReviewStatus: { type: String, trim: true, maxlength: 160, default: null },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "published",
      required: true,
    },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "pages",
    timestamps: true,
  },
);

sitePageMongooseSchema.index({ slug: 1 }, { unique: true });
sitePageMongooseSchema.index({ status: 1, updatedAt: -1 });
sitePageMongooseSchema.index({ category: 1, slug: 1 });

export const SitePageModel: Model<SitePageDocument> =
  (mongoose.models.SitePage as Model<SitePageDocument> | undefined) ??
  mongoose.model<SitePageDocument>("SitePage", sitePageMongooseSchema);
