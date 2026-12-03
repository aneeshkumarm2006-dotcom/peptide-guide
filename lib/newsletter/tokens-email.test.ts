import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildDevMailFilename,
  resolveContactRecipient,
  resolveEmailFromAddress,
  sendEmail,
  syncSubscriberToAudience,
} from "@/lib/email";
import {
  renderContactNotificationEmail,
  renderNewsletterConfirmationEmail,
} from "@/lib/email/templates";
import {
  CONFIRM_TOKEN_TTL_MS,
  generateConfirmToken,
  generateUnsubscribeToken,
  isConfirmTokenExpired,
  signUnsubscribeToken,
  verifySignedUnsubscribeToken,
} from "@/lib/newsletter/tokens";

describe("Newsletter confirmation & signed unsubscribe tokens", () => {
  it("generates unique random single-use confirm tokens expiring after 48 hours", () => {
    const now = new Date("2026-12-03T10:00:00.000Z");
    const first = generateConfirmToken(now);
    const second = generateConfirmToken(now);

    expect(first.token).not.toBe(second.token);
    expect(first.token.length).toBeGreaterThanOrEqual(32);
    expect(first.expiresAt.getTime() - now.getTime()).toBe(CONFIRM_TOKEN_TTL_MS);

    expect(
      isConfirmTokenExpired(
        first.expiresAt,
        new Date(now.getTime() + CONFIRM_TOKEN_TTL_MS - 1_000),
      ),
    ).toBe(false);
    expect(
      isConfirmTokenExpired(
        first.expiresAt,
        new Date(now.getTime() + CONFIRM_TOKEN_TTL_MS),
      ),
    ).toBe(true);
    expect(isConfirmTokenExpired(null, now)).toBe(true);
  });

  it("signs and verifies unsubscribe tokens with HMAC-SHA256 and rejects tampering", () => {
    const rawToken = generateUnsubscribeToken();
    const secret = "test-signing-secret-at-least-32-chars";
    const signed = signUnsubscribeToken(rawToken, secret);

    const verified = verifySignedUnsubscribeToken(signed, secret);
    expect(verified).toEqual({ valid: true, unsubscribeToken: rawToken });

    // Tampered token body
    expect(
      verifySignedUnsubscribeToken(`x${signed.slice(1)}`, secret),
    ).toEqual({ valid: false });

    // Tampered signature (both first and last character, ensuring non-malleable base64url check)
    const [body, sig] = signed.split(".");
    const flippedFirstSig = `${sig!.startsWith("a") ? "b" : "a"}${sig!.slice(1)}`;
    const flippedLastSig = `${sig!.slice(0, -1)}${sig!.endsWith("a") ? "b" : "a"}`;
    expect(
      verifySignedUnsubscribeToken(`${body}.${flippedFirstSig}`, secret),
    ).toEqual({ valid: false });
    expect(
      verifySignedUnsubscribeToken(`${body}.${flippedLastSig}`, secret),
    ).toEqual({ valid: false });

    // Wrong secret
    expect(
      verifySignedUnsubscribeToken(signed, "another-different-secret-value"),
    ).toEqual({ valid: false });

    // Malformed strings
    expect(verifySignedUnsubscribeToken("no-dot-token", secret)).toEqual({
      valid: false,
    });
    expect(verifySignedUnsubscribeToken("", secret)).toEqual({ valid: false });
  });
});

describe("Email templates and Resend stub module", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
    vi.restoreAllMocks();
  });

  it("renders V3 confirmation email with confirm link, signed unsubscribe link, and plain text", () => {
    const rendered = renderNewsletterConfirmationEmail({
      confirmUrl: "http://localhost:3100/newsletter/confirm?token=abc123",
      unsubscribeUrl:
        "http://localhost:3100/newsletter/confirm/unsubscribe?token=raw.sig",
      privacyUrl: "http://localhost:3100/privacy",
      siteUrl: "http://localhost:3100",
    });

    expect(rendered.subject).toContain("My Peptide Guide");
    expect(rendered.html).toContain("#0E5A7A");
    expect(rendered.html).toContain("#F3F7F8");
    expect(rendered.html).toContain("one clear email a month");
    expect(rendered.html).toContain(
      "http://localhost:3100/newsletter/confirm?token=abc123",
    );
    expect(rendered.html).toContain(
      "http://localhost:3100/newsletter/confirm/unsubscribe?token=raw.sig",
    );
    expect(rendered.text).toContain(
      "http://localhost:3100/newsletter/confirm?token=abc123",
    );
    expect(rendered.text).toContain(
      "http://localhost:3100/newsletter/confirm/unsubscribe?token=raw.sig",
    );
  });

  it("renders V3 contact notification email and escapes untrusted HTML", () => {
    const rendered = renderContactNotificationEmail({
      messageId: "674d00000000000000000001",
      kind: "error-report",
      name: '<script>alert("x")</script>',
      email: "reader@example.com",
      pageUrl: "/peptides/semaglutide",
      subject: "Broken citation <img src=x>",
      body: "Line 1\n<b>Bold attempt</b>",
      receivedAt: new Date("2026-12-03T10:00:00.000Z"),
      adminUrl: "http://localhost:3100/admin/messages/674d00000000000000000001",
      siteUrl: "http://localhost:3100",
    });

    expect(rendered.subject).toContain("[Error report]");
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).not.toContain("<b>Bold attempt</b>");
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.html).toContain("/peptides/semaglutide");
    expect(rendered.text).toContain("Page URL: /peptides/semaglutide");
    expect(rendered.text).toContain("Line 1\n<b>Bold attempt</b>");
  });

  it("writes Windows-safe .dev-mail/<timestamp>-<to>.json when RESEND_API_KEY is blank and no-ops audience sync", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "mpg-dev-mail-"));
    tempDirs.push(tempDir);

    const logSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const fixedDate = new Date("2026-12-03T10:20:30.456Z");

    const filename = buildDevMailFilename("Reader+Test@Example.COM", fixedDate);
    expect(filename).not.toContain(":");
    expect(filename).toMatch(/^20261203T102030456Z-reader_test@example\.com\.json$/);

    const sendRes = await sendEmail(
      {
        to: "reader@example.com",
        subject: "Test subject",
        html: "<p>Hello</p>",
        text: "Hello",
      },
      {
        resendApiKey: "",
        siteUrl: "http://localhost:3100",
        devMailDir: tempDir,
        now: fixedDate,
      },
    );

    expect(sendRes.ok).toBe(true);
    expect(sendRes.mode).toBe("stub");
    expect(sendRes.filePath).toBeTruthy();

    const written = JSON.parse(
      await readFile(sendRes.filePath!, "utf8"),
    ) as Record<string, unknown>;
    expect(written.subject).toBe("Test subject");
    expect(written.html).toBe("<p>Hello</p>");
    expect(written.text).toBe("Hello");
    expect(written.to).toBe("reader@example.com");

    const audienceRes = await syncSubscriberToAudience(
      { email: "reader@example.com", unsubscribed: false },
      { resendApiKey: "", resendAudienceId: "" },
    );
    expect(audienceRes).toEqual({ ok: true, mode: "stub", synced: false });
    expect(logSpy).toHaveBeenCalled();

    expect(resolveEmailFromAddress("https://mypeptideguide.com")).toBe(
      "My Peptide Guide <hello@mypeptideguide.com>",
    );
    expect(resolveEmailFromAddress("http://localhost:3100")).toBe(
      "My Peptide Guide <no-reply@mypeptideguide.local>",
    );
    expect(resolveContactRecipient({ resendApiKey: "", contactToEmail: "" })).toBe(
      "inbox@mypeptideguide.local",
    );
  });
});
