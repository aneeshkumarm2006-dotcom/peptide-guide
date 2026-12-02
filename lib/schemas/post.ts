import { z } from "zod";
import {
  contentStatusSchema,
  faqItemSchema,
  imageAssetSchema,
  nullableDateSchema,
  objectIdSchema,
  postTypeSchema,
  slugSchema,
} from "@/lib/schemas/common";

const postBaseFields = {
  title: z.string().trim().min(1, "Post title is required"),
  slug: slugSchema,
  type: postTypeSchema,
  dek: z.string().trim().min(1, "Dek (short summary line) is required"),
  metaDescription: z.string().trim().max(320).optional(),
  keyTakeaways: z.array(z.string().trim().min(1)).default([]),
  body: z.string().trim().min(1, "Markdown body is required"),
  coverImage: imageAssetSchema.nullable().optional().default(null),
  publishedAt: nullableDateSchema.default(null),
  lastReviewed: nullableDateSchema.default(null),
  faqs: z.array(faqItemSchema).default([]),
  status: contentStatusSchema.default("draft"),
  sample: z.boolean().default(false),
};

export const postSchema = z.object({
  ...postBaseFields,
  author: objectIdSchema.nullable().default(null),
  reviewer: objectIdSchema.nullable().default(null),
  relatedPeptides: z.array(objectIdSchema).default([]),
  relatedPosts: z.array(objectIdSchema).default([]),
  studies: z.array(objectIdSchema).default([]),
});

export const postSeedSchema = z.object({
  ...postBaseFields,
  author: slugSchema.nullable().default(null),
  reviewer: slugSchema.nullable().default(null),
  relatedPeptides: z.array(slugSchema).default([]),
  relatedPosts: z.array(slugSchema).default([]),
  studies: z.array(slugSchema).default([]),
});

export type PostInput = z.infer<typeof postSchema>;
export type PostSeedInput = z.infer<typeof postSeedSchema>;
