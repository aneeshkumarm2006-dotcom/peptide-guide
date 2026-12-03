import { describe, expect, it } from "vitest";
import { parseClientEnv, parseServerEnv } from "@/lib/env";
import { DEFAULT_SITE_URL, SITE_NAME, normalizeSiteUrl } from "@/lib/site";

describe("env validation", () => {
  it("allows blank optional values outside production", () => {
    const env = parseServerEnv({
      NODE_ENV: "development",
      MONGODB_URI: "",
      SESSION_SECRET: "",
      RESEND_API_KEY: "",
      CONTACT_TO_EMAIL: "",
      SITE_URL: "",
    });

    expect(env.NODE_ENV).toBe("development");
    expect(env.MONGODB_URI).toBeUndefined();
    expect(env.SESSION_SECRET).toBeUndefined();
    expect(env.CONTACT_TO_EMAIL).toBeUndefined();
    expect(env.SITE_URL).toBeUndefined();
  });

  it("requires MONGODB_URI and SESSION_SECRET in production", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        MONGODB_URI: "",
        SESSION_SECRET: "",
      }),
    ).toThrow(/MONGODB_URI/);

    const env = parseServerEnv({
      NODE_ENV: "production",
      MONGODB_URI: "mongodb://localhost:27017/peptide-prod",
      SESSION_SECRET: "a-long-random-production-session-secret",
      RESEND_API_KEY: "",
      SITE_URL: "http://localhost:3000",
    });

    expect(env.MONGODB_URI).toBe("mongodb://localhost:27017/peptide-prod");
    expect(env.RESEND_API_KEY).toBeUndefined();
  });

  it("exposes only the three public variables in client env", () => {
    const clientEnv = parseClientEnv({
      NEXT_PUBLIC_GA_ID: "",
      NEXT_PUBLIC_CLARITY_ID: "",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      SESSION_SECRET: "must-not-leak",
    });

    expect(clientEnv).toEqual({
      NEXT_PUBLIC_GA_ID: undefined,
      NEXT_PUBLIC_CLARITY_ID: undefined,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
    });
  });
});

describe("site helpers", () => {
  it("exposes the brand name and normalizes SITE_URL", () => {
    expect(SITE_NAME).toBe("My Peptide Guide");
    expect(normalizeSiteUrl(undefined)).toBe(DEFAULT_SITE_URL);
    expect(normalizeSiteUrl("")).toBe(DEFAULT_SITE_URL);
    expect(normalizeSiteUrl("https://example.test///")).toBe(
      "https://example.test",
    );
    expect(normalizeSiteUrl("  http://127.0.0.1:3100/ ")).toBe(
      "http://127.0.0.1:3100",
    );
    expect(() => normalizeSiteUrl("not a url")).toThrow(/not a valid URL/);
    expect(() => normalizeSiteUrl("ftp://example.test")).toThrow(/http/);
  });
});
