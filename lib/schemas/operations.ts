import { z } from "zod";
import {
  contentStatusSchema,
  dateInputSchema,
  internalPathSchema,
  messageKindSchema,
  messageStatusSchema,
  nullableDateSchema,
  redirectCodeSchema,
  slugSchema,
  subscriberStatusSchema,
} from "@/lib/schemas/common";

export const correctionSchema = z.object({
  slug: slugSchema,
  page: internalPathSchema,
  pageTitle: z.string().trim().optional(),
  date: dateInputSchema,
  summary: z.string().trim().min(1, "Correction summary is required"),
  status: contentStatusSchema.default("published"),
  sample: z.boolean().default(false),
});
export const correctionSeedSchema = correctionSchema;
export type CorrectionInput = z.infer<typeof correctionSchema>;

export const messageSchema = z.object({
  kind: messageKindSchema.default("contact"),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().toLowerCase().pipe(z.email("Valid email is required")),
  pageUrl: z.string().trim().max(500).optional(),
  subject: z.string().trim().max(200).optional(),
  body: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(5_000, "Message must be at most 5,000 characters"),
  status: messageStatusSchema.default("new"),
  ipHash: z.string().trim().max(128).optional(),
});
export type MessageInput = z.infer<typeof messageSchema>;

export const subscriberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Valid email is required")),
  status: subscriberStatusSchema.default("pending"),
  confirmToken: z.string().trim().min(16).nullable().default(null),
  confirmTokenExpiresAt: nullableDateSchema.default(null),
  unsubscribeToken: z.string().trim().min(16),
  sourcePage: z.string().trim().max(500).optional(),
  confirmedAt: nullableDateSchema.default(null),
  unsubscribedAt: nullableDateSchema.default(null),
});
export type SubscriberInput = z.infer<typeof subscriberSchema>;

export const adminSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Valid email is required")),
  passwordHash: z.string().trim().min(1, "Password hash is required"),
  totpSecret: z.string().trim().min(16, "TOTP secret is required"),
  lastLoginAt: nullableDateSchema.default(null),
});
export type AdminInput = z.infer<typeof adminSchema>;

export const redirectSchema = z
  .object({
    from: internalPathSchema,
    to: internalPathSchema,
    code: redirectCodeSchema.default(301),
    note: z.string().trim().max(300).optional(),
    sample: z.boolean().default(false),
  })
  .refine((data) => data.from !== data.to, {
    message: "Redirect 'from' and 'to' paths must differ",
    path: ["to"],
  });
export const redirectSeedSchema = redirectSchema;
export type RedirectInput = z.infer<typeof redirectSchema>;

export const rateLimitSchema = z.object({
  key: z.string().trim().min(1, "Rate-limit key is required").max(200),
  count: z.number().int().nonnegative().default(1),
  expiresAt: dateInputSchema,
});
export type RateLimitInput = z.infer<typeof rateLimitSchema>;
