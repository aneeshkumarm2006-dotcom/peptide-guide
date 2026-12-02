import { z } from "zod";
import {
  contentStatusSchema,
  faqItemSchema,
  nullableDateSchema,
  objectIdSchema,
  slugSchema,
} from "@/lib/schemas/common";

const goalBaseFields = {
  name: z.string().trim().min(1, "Goal name is required"),
  slug: slugSchema,
  intro: z.string().trim().min(1, "Goal intro is required"),
  metaDescription: z.string().trim().max(320).optional(),
  body: z.string().trim().min(1, "Goal editorial Markdown body is required"),
  faqs: z.array(faqItemSchema).default([]),
  displayOrder: z.number().int().nonnegative().default(0),
  lastReviewed: nullableDateSchema.default(null),
  status: contentStatusSchema.default("draft"),
  sample: z.boolean().default(false),
};

export const goalSchema = z.object({
  ...goalBaseFields,
  peptides: z.array(objectIdSchema).default([]),
  relatedGoals: z.array(objectIdSchema).default([]),
  author: objectIdSchema.nullable().default(null),
  reviewer: objectIdSchema.nullable().default(null),
});

export const goalSeedSchema = z.object({
  ...goalBaseFields,
  peptides: z.array(slugSchema).default([]),
  relatedGoals: z.array(slugSchema).default([]),
  author: slugSchema.nullable().default(null),
  reviewer: slugSchema.nullable().default(null),
});

export type GoalInput = z.infer<typeof goalSchema>;
export type GoalSeedInput = z.infer<typeof goalSeedSchema>;
