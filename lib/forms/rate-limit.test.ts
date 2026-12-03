import { describe, expect, it, vi } from "vitest";
import {
  FORM_RATE_LIMIT_MAX_SUBMISSIONS,
  buildFormRateLimitKey,
  evaluateConsumedFormRateLimit,
  evaluateFormRateLimit,
  hashClientIp,
} from "@/lib/forms/rate-limit";
import { verifyTurnstileToken } from "@/lib/forms/turnstile";

describe("Public form rate-limit logic (5 submissions per IP per hour)", () => {
  const now = new Date("2026-12-03T12:00:00.000Z");

  it("allows up to 5 submissions in an active 1-hour window and blocks the 6th", () => {
    const expiresAt = new Date(now.getTime() + 45 * 60 * 1000);

    expect(evaluateFormRateLimit({ record: null, now })).toEqual({
      allowed: true,
      count: 0,
      remaining: 5,
      limit: FORM_RATE_LIMIT_MAX_SUBMISSIONS,
      retryAfterSeconds: 0,
    });

    const fourth = evaluateConsumedFormRateLimit({ count: 4, expiresAt, now });
    expect(fourth.allowed).toBe(true);
    expect(fourth.remaining).toBe(1);

    const fifth = evaluateConsumedFormRateLimit({ count: 5, expiresAt, now });
    expect(fifth.allowed).toBe(true);
    expect(fifth.remaining).toBe(0);

    const sixth = evaluateConsumedFormRateLimit({ count: 6, expiresAt, now });
    expect(sixth.allowed).toBe(false);
    expect(sixth.remaining).toBe(0);
    expect(sixth.retryAfterSeconds).toBe(45 * 60);
  });

  it("treats lingered expired TTL records as reset", () => {
    const expired = new Date(now.getTime() - 1000);
    const decision = evaluateFormRateLimit({
      record: { count: 99, expiresAt: expired },
      now,
    });

    expect(decision.allowed).toBe(true);
    expect(decision.count).toBe(0);
    expect(decision.remaining).toBe(5);
  });

  it("hashes normalized client IPs and isolates contact vs newsletter scopes", () => {
    const contactKey = buildFormRateLimitKey("contact", "203.0.113.10, 10.0.0.1");
    const sameContactKey = buildFormRateLimitKey("contact", " 203.0.113.10 ");
    const newsletterKey = buildFormRateLimitKey("newsletter", "203.0.113.10");

    expect(contactKey).toBe(sameContactKey);
    expect(contactKey).not.toBe(newsletterKey);
    expect(contactKey).toMatch(/^form:contact:ip:[a-f0-9]{64}$/);
    expect(hashClientIp("203.0.113.10")).not.toContain("203.0.113.10");
  });
});

describe("Cloudflare Turnstile server verification", () => {
  it("rejects empty tokens without hitting Cloudflare", async () => {
    const fetchMock = vi.fn();
    const res = await verifyTurnstileToken({
      token: "   ",
      secretKey: "1x0000000000000000000000000000000AA",
      nodeEnv: "production",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(res.ok).toBe(false);
    expect(res.errorCodes).toContain("missing-input-response");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("verifies valid tokens against Cloudflare siteverify", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, "error-codes": [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await verifyTurnstileToken({
      token: "XXXX.DUMMY.TOKEN.XXXX",
      remoteIp: "203.0.113.5",
      secretKey: "1x0000000000000000000000000000000AA",
      nodeEnv: "production",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(init.method).toBe("POST");
    expect(String(init.body)).toContain("response=XXXX.DUMMY.TOKEN.XXXX");
    expect(String(init.body)).toContain("remoteip=203.0.113.5");
  });

  it("rejects failed siteverify responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          "error-codes": ["timeout-or-duplicate"],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await verifyTurnstileToken({
      token: "expired-token",
      secretKey: "1x0000000000000000000000000000000AA",
      nodeEnv: "production",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(res.ok).toBe(false);
    expect(res.errorCodes).toContain("timeout-or-duplicate");
  });

  it("allows offline network mock strictly behind NODE_ENV=test and fails closed otherwise", async () => {
    const networkFailure = vi
      .fn()
      .mockRejectedValue(new TypeError("fetch failed"));

    const inProd = await verifyTurnstileToken({
      token: "token-123",
      secretKey: "1x0000000000000000000000000000000AA",
      nodeEnv: "production",
      fetchImpl: networkFailure as unknown as typeof fetch,
    });
    expect(inProd.ok).toBe(false);
    expect(inProd.errorCodes).toContain("network-error");

    const inDev = await verifyTurnstileToken({
      token: "token-123",
      secretKey: "1x0000000000000000000000000000000AA",
      nodeEnv: "development",
      fetchImpl: networkFailure as unknown as typeof fetch,
    });
    expect(inDev.ok).toBe(false);

    const inTest = await verifyTurnstileToken({
      token: "token-123",
      secretKey: "1x0000000000000000000000000000000AA",
      nodeEnv: "test",
      fetchImpl: networkFailure as unknown as typeof fetch,
    });
    expect(inTest.ok).toBe(true);
    expect(inTest.mocked).toBe(true);
  });
});
