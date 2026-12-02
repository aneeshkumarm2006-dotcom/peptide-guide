import { describe, expect, it } from "vitest";
import {
  assertSafeForDevFixture,
  isLocalhostMongoUri,
} from "@/lib/admin/create-admin-helpers";
import { sanitizeAdminNextPath } from "@/lib/admin/auth";
import { hashAdminPassword, verifyAdminPassword } from "@/lib/admin/password";
import {
  buildEmailRateLimitKey,
  buildIpRateLimitKey,
  evaluateLoginRateLimit,
  normalizeClientIp,
} from "@/lib/admin/rate-limit";
import {
  addUtcMonths,
  computePagesDueForReview,
  evaluatePageReviewState,
} from "@/lib/admin/review-schedule";
import {
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  extractValidAdminSession,
  extractValidPendingMfa,
  getAdminSessionOptions,
} from "@/lib/admin/session";
import {
  buildTotpUri,
  generateTotpCode,
  generateTotpSecret,
  normalizeTotpCode,
  verifyTotpCode,
} from "@/lib/admin/totp";

const TEST_SECRET = "a".repeat(48);

describe("admin password hashing (argon2id)", () => {
  it("hashes with argon2id and verifies matching/non-matching passwords", async () => {
    const hash = await hashAdminPassword("correct-horse-battery-staple");
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(
      verifyAdminPassword(hash, "correct-horse-battery-staple"),
    ).resolves.toBe(true);
    await expect(verifyAdminPassword(hash, "wrong-password")).resolves.toBe(
      false,
    );
    await expect(verifyAdminPassword("not-a-valid-hash", "any")).resolves.toBe(
      false,
    );
  });
});

describe("admin TOTP (otplib)", () => {
  it("generates a secret, otpauth URI, and verifies current and spaced codes", async () => {
    const secret = generateTotpSecret();
    expect(secret.length).toBeGreaterThanOrEqual(16);

    const uri = buildTotpUri("editor@example.com", secret);
    expect(uri).toMatch(/^otpauth:\/\/totp\//);
    expect(uri).toContain(secret);
    expect(uri).toContain("My%20Peptide%20Guide");

    const epoch = 1_760_000_000;
    const code = await generateTotpCode(secret, epoch);
    expect(code).toMatch(/^\d{6}$/);

    await expect(verifyTotpCode(secret, code, { epoch })).resolves.toBe(true);
    await expect(
      verifyTotpCode(secret, `${code.slice(0, 3)} ${code.slice(3)}`, { epoch }),
    ).resolves.toBe(true);
    // ±1 step tolerance (30s)
    await expect(
      verifyTotpCode(secret, code, { epoch: epoch + 30 }),
    ).resolves.toBe(true);
    // Outside tolerance (90s)
    await expect(
      verifyTotpCode(secret, code, { epoch: epoch + 90 }),
    ).resolves.toBe(false);
    // Rejects malformed / wrong codes
    await expect(verifyTotpCode(secret, "abcdef", { epoch })).resolves.toBe(
      false,
    );
    await expect(verifyTotpCode(secret, "123", { epoch })).resolves.toBe(false);
    expect(normalizeTotpCode("123-456 ")).toBe("123456");
  });
});

describe("admin session configuration & validation", () => {
  it("configures iron-session cookie with httpOnly, sameSite lax, 8h TTL, and secure in production", () => {
    const devOpts = getAdminSessionOptions({
      password: TEST_SECRET,
      nodeEnv: "development",
    });
    expect(devOpts.cookieName).toBe(ADMIN_SESSION_COOKIE_NAME);
    expect(devOpts.ttl).toBe(8 * 60 * 60);
    expect(devOpts.ttl).toBe(ADMIN_SESSION_TTL_SECONDS);
    expect(devOpts.cookieOptions?.httpOnly).toBe(true);
    expect(devOpts.cookieOptions?.sameSite).toBe("lax");
    expect(devOpts.cookieOptions?.secure).toBe(false);
    expect(devOpts.cookieOptions?.path).toBe("/");

    const prodOpts = getAdminSessionOptions({
      password: TEST_SECRET,
      nodeEnv: "production",
    });
    expect(prodOpts.cookieOptions?.secure).toBe(true);
  });

  it("rejects short SESSION_SECRET", () => {
    expect(() =>
      getAdminSessionOptions({ password: "too-short", nodeEnv: "development" }),
    ).toThrow(/at least 32 characters/);
  });

  it("validates authenticated session vs pending MFA vs expired session", () => {
    const now = 1_760_000_000_000;
    // Pending MFA only is NOT an authenticated admin session
    const pendingOnly = {
      authenticated: false,
      pendingMfa: {
        adminId: "507f1f77bcf86cd799439011",
        email: "admin@example.com",
        expiresAt: now + 60_000,
      },
    };
    expect(extractValidAdminSession(pendingOnly, now)).toBeNull();
    expect(extractValidPendingMfa(pendingOnly, now)).toEqual(
      pendingOnly.pendingMfa,
    );
    expect(extractValidPendingMfa(pendingOnly, now + 60_001)).toBeNull();

    // Valid authenticated session
    const valid = {
      authenticated: true,
      adminId: "507f1f77bcf86cd799439011",
      email: "admin@example.com",
      issuedAt: now,
      expiresAt: now + ADMIN_SESSION_TTL_SECONDS * 1000,
    };
    expect(extractValidAdminSession(valid, now)).toEqual({
      adminId: valid.adminId,
      email: valid.email,
      issuedAt: valid.issuedAt,
      expiresAt: valid.expiresAt,
    });
    // Expired session
    expect(
      extractValidAdminSession(valid, now + ADMIN_SESSION_TTL_SECONDS * 1000),
    ).toBeNull();
  });

  it("sanitizes post-login next redirect paths strictly to /admin/*", () => {
    expect(sanitizeAdminNextPath("/admin/peptides")).toBe("/admin/peptides");
    expect(sanitizeAdminNextPath("/admin/messages?status=new")).toBe(
      "/admin/messages?status=new",
    );
    expect(sanitizeAdminNextPath("/admin/login")).toBe("/admin");
    expect(sanitizeAdminNextPath("//evil.example/admin")).toBe("/admin");
    expect(sanitizeAdminNextPath("https://evil.example/admin")).toBe("/admin");
    expect(sanitizeAdminNextPath("/peptides/semaglutide")).toBe("/admin");
    expect(sanitizeAdminNextPath(undefined)).toBe("/admin");
  });
});

describe("admin failed-login rate limiting", () => {
  it("blocks when email or IP reaches threshold and ignores stale expired records", () => {
    const now = new Date("2026-12-02T12:00:00.000Z");
    const future = new Date("2026-12-02T12:10:00.000Z");
    const past = new Date("2026-12-02T11:59:00.000Z");

    expect(
      evaluateLoginRateLimit({
        emailRecord: { count: 4, expiresAt: future },
        ipRecord: { count: 14, expiresAt: future },
        now,
      }),
    ).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      emailCount: 4,
      ipCount: 14,
    });

    const emailBlocked = evaluateLoginRateLimit({
      emailRecord: { count: 5, expiresAt: future },
      ipRecord: { count: 2, expiresAt: future },
      now,
    });
    expect(emailBlocked.allowed).toBe(false);
    expect(emailBlocked.retryAfterSeconds).toBe(600);

    const ipBlocked = evaluateLoginRateLimit({
      emailRecord: null,
      ipRecord: { count: 15, expiresAt: future },
      now,
    });
    expect(ipBlocked.allowed).toBe(false);
    expect(ipBlocked.retryAfterSeconds).toBe(600);

    // Expired records lingering before MongoDB TTL reaper must not block
    expect(
      evaluateLoginRateLimit({
        emailRecord: { count: 99, expiresAt: past },
        ipRecord: { count: 99, expiresAt: past },
        now,
      }),
    ).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      emailCount: 0,
      ipCount: 0,
    });
  });

  it("normalizes client IPs and hashes rate-limit keys", () => {
    expect(normalizeClientIp("203.0.113.10, 10.0.0.1")).toBe("203.0.113.10");
    expect(normalizeClientIp(null)).toBe("unknown");
    expect(buildIpRateLimitKey("127.0.0.1")).toMatch(/^admin-login:ip:[0-9a-f]{64}$/);
    expect(buildEmailRateLimitKey("Editor@Example.com")).toBe(
      buildEmailRateLimitKey("  editor@example.com "),
    );
  });
});

describe("6-month re-review schedule calculation", () => {
  it("clamps month-end dates when adding 6 calendar months in UTC", () => {
    expect(
      addUtcMonths(new Date("2026-08-31T00:00:00.000Z"), 6).toISOString(),
    ).toBe("2027-02-28T00:00:00.000Z");
    expect(
      addUtcMonths(new Date("2027-08-31T00:00:00.000Z"), 6).toISOString(),
    ).toBe("2028-02-29T00:00:00.000Z");
  });

  it("classifies overdue, due within 30 days, never reviewed, and current pages", () => {
    const now = new Date("2026-12-02T00:00:00.000Z");

    const overdue = evaluatePageReviewState("2026-05-20T00:00:00.000Z", now);
    expect(overdue.state).toBe("overdue");
    expect(overdue.statusLabel).toMatch(/^Overdue by \d+ days$/);

    const dueSoon = evaluatePageReviewState("2026-06-15T00:00:00.000Z", now);
    expect(dueSoon.state).toBe("due-soon");
    expect(dueSoon.daysUntilDue).toBe(13);
    expect(dueSoon.statusLabel).toBe("Due in 13 days");

    const current = evaluatePageReviewState("2026-09-01T00:00:00.000Z", now);
    expect(current.state).toBe("current");

    const never = evaluatePageReviewState(null, now);
    expect(never.state).toBe("never-reviewed");
    expect(never.statusLabel).toBe("Never reviewed");

    const queue = computePagesDueForReview(
      [
        {
          id: "1",
          collection: "peptides",
          collectionLabel: "Peptide",
          title: "Fresh Peptide",
          slug: "fresh",
          status: "published",
          lastReviewed: "2026-10-01T00:00:00.000Z",
          href: "/admin/peptides",
        },
        {
          id: "2",
          collection: "peptides",
          collectionLabel: "Peptide",
          title: "Never Reviewed Peptide",
          slug: "never",
          status: "published",
          lastReviewed: null,
          href: "/admin/peptides",
        },
        {
          id: "3",
          collection: "goals",
          collectionLabel: "Goal",
          title: "Due Soon Goal",
          slug: "due-soon",
          status: "published",
          lastReviewed: "2026-06-10T00:00:00.000Z",
          href: "/admin/goals",
        },
        {
          id: "4",
          collection: "posts",
          collectionLabel: "Post",
          title: "Overdue Guide",
          slug: "overdue",
          status: "published",
          lastReviewed: "2026-04-01T00:00:00.000Z",
          href: "/admin/posts",
        },
      ],
      now,
    );

    expect(queue.map((item) => item.slug)).toEqual([
      "overdue",
      "due-soon",
      "never",
    ]);
  });
});

describe("create-admin --dev-fixture safety guards", () => {
  it("accepts only localhost mongodb:// URIs and non-production NODE_ENV", () => {
    expect(
      isLocalhostMongoUri(
        "mongodb://localhost:27017/peptide-dev?directConnection=true",
      ),
    ).toBe(true);
    expect(isLocalhostMongoUri("mongodb://127.0.0.1:27017/peptide-dev")).toBe(
      true,
    );
    expect(isLocalhostMongoUri("mongodb://[::1]:27017/peptide-dev")).toBe(true);
    expect(
      isLocalhostMongoUri("mongodb://user:pass@localhost:27017/peptide-dev"),
    ).toBe(true);

    expect(
      isLocalhostMongoUri("mongodb+srv://cluster0.abcde.mongodb.net/prod"),
    ).toBe(false);
    expect(
      isLocalhostMongoUri("mongodb://10.0.0.5:27017/peptide-prod"),
    ).toBe(false);
    expect(
      isLocalhostMongoUri(
        "mongodb://localhost:27017,remote.example.com:27017/db",
      ),
    ).toBe(false);
    expect(isLocalhostMongoUri(undefined)).toBe(false);

    expect(() =>
      assertSafeForDevFixture({
        nodeEnv: "production",
        mongoUri: "mongodb://localhost:27017/peptide-dev",
      }),
    ).toThrow(/NODE_ENV=production/);

    expect(() =>
      assertSafeForDevFixture({
        nodeEnv: "development",
        mongoUri: "mongodb+srv://cluster0.mongodb.net/peptide-prod",
      }),
    ).toThrow(/localhost/);

    expect(() =>
      assertSafeForDevFixture({
        nodeEnv: "development",
        mongoUri: "mongodb://localhost:27017/peptide-dev?directConnection=true",
      }),
    ).not.toThrow();
  });
});
