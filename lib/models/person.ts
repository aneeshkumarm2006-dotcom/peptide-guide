import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  PERSON_ROLES,
  SLUG_REGEX,
  type ContentStatus,
  type ImageAsset,
  type PersonRole,
} from "@/lib/schemas/index";
import { imageAssetSubSchema } from "@/lib/models/shared";

export interface PersonDocument {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  role: PersonRole;
  credentials: string;
  jobTitle?: string;
  licenceNumber?: string;
  licenceLookupUrl?: string;
  bio: string;
  photo: ImageAsset | null;
  conflicts: string;
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const personMongooseSchema = new Schema<PersonDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    role: { type: String, enum: PERSON_ROLES, required: true },
    credentials: { type: String, trim: true, default: "" },
    jobTitle: { type: String, trim: true },
    licenceNumber: { type: String, trim: true },
    licenceLookupUrl: { type: String, trim: true },
    bio: { type: String, required: true, trim: true },
    photo: { type: imageAssetSubSchema, default: null },
    conflicts: { type: String, trim: true, default: "None declared." },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "draft",
      required: true,
    },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "people",
    timestamps: true,
  },
);

personMongooseSchema.index({ slug: 1 }, { unique: true });
personMongooseSchema.index({ status: 1, updatedAt: -1 });
personMongooseSchema.index({ role: 1 });

export const PersonModel: Model<PersonDocument> =
  (mongoose.models.Person as Model<PersonDocument> | undefined) ??
  mongoose.model<PersonDocument>("Person", personMongooseSchema);
