import "@/lib/zod-config";
import { z } from "zod";

const emptyToUndefined = (value: unknown): unknown =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().min(1).optional(),
);

export const siteUrlSchema = z.preprocess(
  emptyToUndefined,
  z.url().optional(),
);

const optionalEmail = z.preprocess(emptyToUndefined, z.email().optional());

const nodeEnvSchema = z.preprocess(
  emptyToUndefined,
  z.enum(["development", "test", "production"]).default("development"),
);

export const clientEnvSchema = z.object({
  NEXT_PUBLIC_GA_ID: optionalString,
  NEXT_PUBLIC_CLARITY_ID: optionalString,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optionalString,
});

export const serverEnvSchema = z
  .object({
    NODE_ENV: nodeEnvSchema,
    MONGODB_URI: optionalString,
    SESSION_SECRET: optionalString,
    RESEND_API_KEY: optionalString,
    RESEND_AUDIENCE_ID: optionalString,
    CONTACT_TO_EMAIL: optionalEmail,
    TURNSTILE_SECRET_KEY: optionalString,
    CLOUDINARY_CLOUD_NAME: optionalString,
    CLOUDINARY_API_KEY: optionalString,
    CLOUDINARY_API_SECRET: optionalString,
    REVALIDATE_SECRET: optionalString,
    SITE_URL: siteUrlSchema,
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== "production") {
      return;
    }
    if (!data.MONGODB_URI) {
      ctx.addIssue({
        code: "custom",
        path: ["MONGODB_URI"],
        message: "MONGODB_URI is required in production",
      });
    }
    if (!data.SESSION_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["SESSION_SECRET"],
        message: "SESSION_SECRET is required in production",
      });
    }
  });

export type ClientEnv = z.infer<typeof clientEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

type EnvInput = Record<string, string | undefined>;

export function parseClientEnv(input: EnvInput): ClientEnv {
  return clientEnvSchema.parse({
    NEXT_PUBLIC_GA_ID: input.NEXT_PUBLIC_GA_ID,
    NEXT_PUBLIC_CLARITY_ID: input.NEXT_PUBLIC_CLARITY_ID,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: input.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  });
}

export function parseServerEnv(input: EnvInput): ServerEnv {
  return serverEnvSchema.parse(input);
}

let cachedClientEnv: ClientEnv | null = null;
let cachedServerEnv: ServerEnv | null = null;

export function getClientEnv(): ClientEnv {
  if (!cachedClientEnv) {
    // Explicit literal lookups allow Next.js to inline public env vars in client bundles.
    cachedClientEnv = clientEnvSchema.parse({
      NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID,
      NEXT_PUBLIC_CLARITY_ID: process.env.NEXT_PUBLIC_CLARITY_ID,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY:
        process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    });
  }
  return cachedClientEnv;
}

export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() cannot be called in browser code");
  }
  if (!cachedServerEnv) {
    cachedServerEnv = serverEnvSchema.parse(process.env);
  }
  return cachedServerEnv;
}

export function resetEnvCache(): void {
  cachedClientEnv = null;
  cachedServerEnv = null;
}
