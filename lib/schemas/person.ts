import { z } from "zod";
import {
  contentStatusSchema,
  httpUrlSchema,
  imageAssetSchema,
  personRoleSchema,
  slugSchema,
} from "@/lib/schemas/common";

export const personSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required"),
    slug: slugSchema,
    role: personRoleSchema,
    credentials: z.string().trim().default(""),
    jobTitle: z.string().trim().optional(),
    licenceNumber: z.string().trim().optional(),
    licenceLookupUrl: httpUrlSchema.optional(),
    bio: z.string().trim().min(1, "Bio is required"),
    photo: imageAssetSchema.nullable().optional().default(null),
    conflicts: z.string().trim().default("None declared."),
    status: contentStatusSchema.default("draft"),
    sample: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (
      (data.role === "reviewer" || data.role === "both") &&
      data.status === "published" &&
      data.credentials.trim().length === 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["credentials"],
        message: "Published medical reviewers must list their credentials",
      });
    }
  });

export const personSeedSchema = personSchema;

export type PersonInput = z.infer<typeof personSchema>;
export type PersonSeedInput = z.infer<typeof personSeedSchema>;
