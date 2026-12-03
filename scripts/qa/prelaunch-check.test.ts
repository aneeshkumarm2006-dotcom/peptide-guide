import { describe, expect, it } from "vitest";
import {
  REQUIRED_ENV,
  checkAdminExists,
  checkContentSeeded,
  checkDevPreview,
  checkMongoUri,
  checkRequiredEnv,
  checkReviewerFlag,
  checkSampleDocs,
  checkSessionSecret,
  checkSiteUrl,
  checkTurnstile,
  formatReport,
  isTurnstileTestKey,
  looksLikePlaceholder,
  parseArgs,
  parseMongoUri,
  redactSecrets,
  summarize,
  type DatabaseFacts,
  type EnvMap,
} from "@/scripts/qa/prelaunch-check";

const GOOD_ENV: EnvMap = {
  MONGODB_URI: "mongodb+srv://app:s3cret@cluster0.abcde.mongodb.net/peptideguide?retryWrites=true",
  SESSION_SECRET: "a".repeat(40),
  REVALIDATE_SECRET: "b".repeat(40),
  SITE_URL: "https://www.example-peptides.org",
  RESEND_API_KEY: "re_live_value",
  RESEND_AUDIENCE_ID: "aud_123",
  CONTACT_TO_EMAIL: "inbox@example-peptides.org",
  TURNSTILE_SECRET_KEY: "0x4AAAAAAAsecretvalue",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAAsitekeyvalue",
  CLOUDINARY_CLOUD_NAME: "demo",
  CLOUDINARY_API_KEY: "123456789",
  CLOUDINARY_API_SECRET: "cloudinary-secret",
};

const CLEAN_FACTS: DatabaseFacts = {
  databaseName: "peptideguide",
  sampleCounts: [
    { model: "Post", collection: "posts", hasStatus: true, count: 0 },
    { model: "Redirect", collection: "redirects", hasStatus: false, count: 0 },
  ],
  publishedPeptides: 30,
  adminCount: 1,
};

describe("required env vars", () => {
  it("passes when everything is set", () => {
    expect(checkRequiredEnv(GOOD_ENV).status).toBe("pass");
  });

  it("names each missing variable and never prints values", () => {
    const result = checkRequiredEnv({ ...GOOD_ENV, RESEND_API_KEY: "  ", SITE_URL: undefined });
    expect(result.status).toBe("fail");
    expect(result.detail).toContain("RESEND_API_KEY");
    expect(result.detail).toContain("SITE_URL");
    expect(result.detail).not.toContain("s3cret");
  });

  it("requires the whole production list", () => {
    const names = REQUIRED_ENV.map((entry) => entry.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "MONGODB_URI",
        "SESSION_SECRET",
        "SITE_URL",
        "TURNSTILE_SECRET_KEY",
        "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
        "CLOUDINARY_API_SECRET",
      ]),
    );
  });

  it("flags template values", () => {
    expect(looksLikePlaceholder("mongodb+srv://<user>:<password>@host/db")).toBe(true);
    expect(looksLikePlaceholder("change-me")).toBe(true);
    expect(looksLikePlaceholder("9f2c4e7a1b")).toBe(false);
    const result = checkRequiredEnv({ ...GOOD_ENV, CONTACT_TO_EMAIL: "<your-inbox>" });
    expect(result.status).toBe("fail");
    expect(result.detail).toContain("CONTACT_TO_EMAIL");
  });
});

describe("SESSION_SECRET", () => {
  it("fails when short or missing, passes at 32 characters", () => {
    expect(checkSessionSecret({}).status).toBe("fail");
    expect(checkSessionSecret({ SESSION_SECRET: "short" }).status).toBe("fail");
    expect(checkSessionSecret({ SESSION_SECRET: "x".repeat(32) }).status).toBe("pass");
  });
});

describe("SITE_URL", () => {
  it("fails when blank, invalid, local or not https", () => {
    expect(checkSiteUrl(undefined).status).toBe("fail");
    expect(checkSiteUrl("not a url").status).toBe("fail");
    expect(checkSiteUrl("http://localhost:3000").status).toBe("fail");
    expect(checkSiteUrl("http://127.0.0.1:3100").status).toBe("fail");
    expect(checkSiteUrl("https://mypeptideguide.local").status).toBe("fail");
    expect(checkSiteUrl("http://www.example-peptides.org").status).toBe("fail");
  });

  it("warns on a vercel.app address and on extra path", () => {
    expect(checkSiteUrl("https://my-peptide-guide.vercel.app").status).toBe("warn");
    expect(checkSiteUrl("https://www.example-peptides.org/home").status).toBe("warn");
  });

  it("passes a clean https domain with or without a trailing slash", () => {
    expect(checkSiteUrl("https://www.example-peptides.org").status).toBe("pass");
    expect(checkSiteUrl("https://www.example-peptides.org/").status).toBe("pass");
  });
});

describe("Turnstile keys", () => {
  it("recognises every published test key", () => {
    expect(isTurnstileTestKey("1x00000000000000000000AA")).toBe(true);
    expect(isTurnstileTestKey("2x00000000000000000000AB")).toBe(true);
    expect(isTurnstileTestKey("3x00000000000000000000FF")).toBe(true);
    expect(isTurnstileTestKey("1x0000000000000000000000000000000AA")).toBe(true);
    expect(isTurnstileTestKey("0x4AAAAAAAsitekeyvalue")).toBe(false);
    expect(isTurnstileTestKey(undefined)).toBe(false);
  });

  it("fails on test keys and missing keys, passes on real-looking keys", () => {
    const testKeys: EnvMap = {
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
    };
    const result = checkTurnstile(testKeys);
    expect(result.status).toBe("fail");
    expect(result.detail).toContain("TURNSTILE_SECRET_KEY");
    expect(checkTurnstile({}).status).toBe("fail");
    expect(checkTurnstile(GOOD_ENV).status).toBe("pass");
  });
});

describe("MONGODB_URI", () => {
  it("never returns credentials when parsing", () => {
    const parsed = parseMongoUri(GOOD_ENV.MONGODB_URI ?? "");
    expect(parsed).toEqual({ hosts: ["cluster0.abcde.mongodb.net"], database: "peptideguide" });
    expect(JSON.stringify(parsed)).not.toContain("s3cret");
  });

  it("fails local hosts, a missing database name and the default test database", () => {
    expect(checkMongoUri("mongodb://localhost:27017/peptide-dev?directConnection=true").status).toBe("fail");
    expect(checkMongoUri("mongodb+srv://u:p@cluster0.abcde.mongodb.net/?retryWrites=true").status).toBe("fail");
    expect(checkMongoUri("mongodb+srv://u:p@cluster0.abcde.mongodb.net/test").status).toBe("fail");
    expect(checkMongoUri("postgres://x").status).toBe("fail");
    expect(checkMongoUri(undefined).status).toBe("fail");
  });

  it("handles multi-host strings and passes a remote database", () => {
    expect(checkMongoUri("mongodb://u:p@h1.example.net:27017,h2.example.net:27017/peptideguide").status).toBe("pass");
    expect(checkMongoUri(GOOD_ENV.MONGODB_URI).status).toBe("pass");
  });

  it("redacts connection strings from error text", () => {
    const text = redactSecrets("failed for mongodb+srv://app:s3cret@cluster0.abcde.mongodb.net/peptideguide: auth");
    expect(text).not.toContain("s3cret");
    expect(text).toContain("[connection string hidden]");
  });
});

describe("dev preview and reviewer flag", () => {
  it("fails only when ENABLE_DEV_PREVIEW is 1", () => {
    expect(checkDevPreview({ ENABLE_DEV_PREVIEW: "1" }).status).toBe("fail");
    expect(checkDevPreview({}).status).toBe("pass");
  });

  it("fails while the reviewer flag is false", () => {
    expect(checkReviewerFlag(false).status).toBe("fail");
    expect(checkReviewerFlag(true).status).toBe("pass");
  });
});

describe("database checks", () => {
  it("fails when a sample doc is published or live", () => {
    const result = checkSampleDocs({
      ...CLEAN_FACTS,
      sampleCounts: [
        { model: "Post", collection: "posts", hasStatus: true, count: 1 },
        { model: "Redirect", collection: "redirects", hasStatus: false, count: 2 },
      ],
    });
    expect(result.status).toBe("fail");
    expect(result.detail).toContain("posts: 1 published");
    expect(result.detail).toContain("redirects: 2");
  });

  it("passes a clean, seeded database with an admin", () => {
    expect(checkSampleDocs(CLEAN_FACTS).status).toBe("pass");
    expect(checkContentSeeded(CLEAN_FACTS).status).toBe("pass");
    expect(checkAdminExists(CLEAN_FACTS).status).toBe("pass");
  });

  it("fails an empty database and a missing admin", () => {
    expect(checkContentSeeded({ ...CLEAN_FACTS, publishedPeptides: 0 }).status).toBe("fail");
    expect(checkAdminExists({ ...CLEAN_FACTS, adminCount: 0 }).status).toBe("fail");
  });
});

describe("report and arguments", () => {
  it("counts results and is not ready with any failure", () => {
    const summary = summarize([checkSessionSecret({}), checkDevPreview({})]);
    expect(summary).toEqual({ pass: 1, warn: 0, fail: 1, ready: false });
  });

  it("prints a fix line for non-passing checks only", () => {
    const report = formatReport([checkSessionSecret({}), checkDevPreview({})], "test");
    expect(report).toContain("[FAIL] SESSION_SECRET strength");
    expect(report).toContain("[PASS] Dev preview pages are off");
    expect(report).toContain("NOT READY TO LAUNCH");
    expect(report.match(/Fix:/g)).toHaveLength(1);
  });

  it("parses both flag spellings and ignores a literal --", () => {
    expect(parseArgs(["--", "--file=.env.prod"]).envFile).toBe(".env.prod");
    expect(parseArgs(["--file", ".env.prod"]).envFile).toBe(".env.prod");
    expect(parseArgs(["-h"]).help).toBe(true);
    expect(() => parseArgs(["--file"])).toThrow();
    expect(() => parseArgs(["--nope"])).toThrow();
  });
});
