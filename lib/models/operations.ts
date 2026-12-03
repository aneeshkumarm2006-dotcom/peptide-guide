import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  CONTENT_STATUSES,
  MESSAGE_KINDS,
  MESSAGE_STATUSES,
  REDIRECT_CODES,
  SLUG_REGEX,
  SUBSCRIBER_STATUSES,
  type ContentStatus,
  type MessageKind,
  type MessageStatus,
  type RedirectCode,
  type SubscriberStatus,
} from "@/lib/schemas/index";

/** 180 days in seconds for the messages TTL index (techstack §3). */
export const MESSAGE_TTL_SECONDS = 180 * 24 * 60 * 60;

export interface CorrectionDocument {
  _id: Types.ObjectId;
  slug: string;
  page: string;
  pageTitle?: string;
  date: Date;
  summary: string;
  status: ContentStatus;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const correctionMongooseSchema = new Schema<CorrectionDocument>(
  {
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: SLUG_REGEX,
    },
    page: { type: String, required: true, trim: true },
    pageTitle: { type: String, trim: true },
    date: { type: Date, required: true },
    summary: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: "published",
      required: true,
    },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "corrections",
    timestamps: true,
  },
);

correctionMongooseSchema.index({ slug: 1 }, { unique: true });
correctionMongooseSchema.index({ status: 1, updatedAt: -1 });
correctionMongooseSchema.index({ date: -1 });

export const CorrectionModel: Model<CorrectionDocument> =
  (mongoose.models.Correction as Model<CorrectionDocument> | undefined) ??
  mongoose.model<CorrectionDocument>("Correction", correctionMongooseSchema);

export interface MessageDocument {
  _id: Types.ObjectId;
  kind: MessageKind;
  name?: string;
  email: string;
  pageUrl?: string;
  subject?: string;
  body: string;
  status: MessageStatus;
  ipHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const messageMongooseSchema = new Schema<MessageDocument>(
  {
    kind: {
      type: String,
      enum: MESSAGE_KINDS,
      default: "contact",
      required: true,
    },
    name: { type: String, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    pageUrl: { type: String, trim: true, maxlength: 500 },
    subject: { type: String, trim: true, maxlength: 200 },
    body: { type: String, required: true, trim: true, maxlength: 5_000 },
    status: {
      type: String,
      enum: MESSAGE_STATUSES,
      default: "new",
      required: true,
    },
    ipHash: { type: String, trim: true, maxlength: 128 },
  },
  {
    collection: "messages",
    timestamps: true,
  },
);

messageMongooseSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: MESSAGE_TTL_SECONDS },
);
messageMongooseSchema.index({ status: 1, createdAt: -1 });

export const MessageModel: Model<MessageDocument> =
  (mongoose.models.Message as Model<MessageDocument> | undefined) ??
  mongoose.model<MessageDocument>("Message", messageMongooseSchema);

export interface SubscriberDocument {
  _id: Types.ObjectId;
  email: string;
  status: SubscriberStatus;
  confirmToken: string | null;
  confirmTokenExpiresAt: Date | null;
  unsubscribeToken: string;
  sourcePage?: string;
  confirmedAt: Date | null;
  unsubscribedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const subscriberMongooseSchema = new Schema<SubscriberDocument>(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    status: {
      type: String,
      enum: SUBSCRIBER_STATUSES,
      default: "pending",
      required: true,
    },
    confirmToken: { type: String, trim: true, default: null },
    confirmTokenExpiresAt: { type: Date, default: null },
    unsubscribeToken: { type: String, required: true, trim: true },
    sourcePage: { type: String, trim: true, maxlength: 500 },
    confirmedAt: { type: Date, default: null },
    unsubscribedAt: { type: Date, default: null },
  },
  {
    collection: "subscribers",
    timestamps: true,
  },
);

subscriberMongooseSchema.index({ email: 1 }, { unique: true });
subscriberMongooseSchema.index(
  { confirmToken: 1 },
  { partialFilterExpression: { confirmToken: { $type: "string" } } },
);
subscriberMongooseSchema.index({ unsubscribeToken: 1 });
subscriberMongooseSchema.index({ status: 1 });

export const SubscriberModel: Model<SubscriberDocument> =
  (mongoose.models.Subscriber as Model<SubscriberDocument> | undefined) ??
  mongoose.model<SubscriberDocument>("Subscriber", subscriberMongooseSchema);

export interface AdminDocument {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  totpSecret: string;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const adminMongooseSchema = new Schema<AdminDocument>(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    totpSecret: { type: String, required: true },
    lastLoginAt: { type: Date, default: null },
  },
  {
    collection: "admins",
    timestamps: true,
  },
);

adminMongooseSchema.index({ email: 1 }, { unique: true });

export const AdminModel: Model<AdminDocument> =
  (mongoose.models.Admin as Model<AdminDocument> | undefined) ??
  mongoose.model<AdminDocument>("Admin", adminMongooseSchema);

export interface RedirectDocument {
  _id: Types.ObjectId;
  from: string;
  to: string;
  code: RedirectCode;
  note?: string;
  sample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const redirectMongooseSchema = new Schema<RedirectDocument>(
  {
    from: { type: String, required: true, trim: true },
    to: { type: String, required: true, trim: true },
    code: {
      type: Number,
      enum: REDIRECT_CODES,
      default: 301,
      required: true,
    },
    note: { type: String, trim: true, maxlength: 300 },
    sample: { type: Boolean, default: false },
  },
  {
    collection: "redirects",
    timestamps: true,
  },
);

redirectMongooseSchema.index({ from: 1 }, { unique: true });

export const RedirectModel: Model<RedirectDocument> =
  (mongoose.models.Redirect as Model<RedirectDocument> | undefined) ??
  mongoose.model<RedirectDocument>("Redirect", redirectMongooseSchema);

export interface RateLimitDocument {
  _id: Types.ObjectId;
  key: string;
  count: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const rateLimitMongooseSchema = new Schema<RateLimitDocument>(
  {
    key: { type: String, required: true, trim: true, maxlength: 200 },
    count: { type: Number, required: true, default: 1, min: 0 },
    expiresAt: { type: Date, required: true },
  },
  {
    collection: "rateLimits",
    timestamps: true,
  },
);

rateLimitMongooseSchema.index({ key: 1 }, { unique: true });
rateLimitMongooseSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitModel: Model<RateLimitDocument> =
  (mongoose.models.RateLimit as Model<RateLimitDocument> | undefined) ??
  mongoose.model<RateLimitDocument>("RateLimit", rateLimitMongooseSchema);
