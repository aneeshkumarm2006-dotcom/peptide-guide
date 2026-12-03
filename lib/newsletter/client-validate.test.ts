import { describe, expect, it } from "vitest";
import { newsletterSubscribeSchema } from "@/lib/schemas/forms";
import {
  NEWSLETTER_EMAIL_ERROR,
  isPlausibleEmail,
  normalizeNewsletterEmail,
  normalizeSourcePage,
} from "@/lib/newsletter/client-validate";

describe("newsletter client pre-checks", () => {
  it("trims and lowercases the email like the server schema", () => {
    expect(normalizeNewsletterEmail("  Reader@Example.COM ")).toBe("reader@example.com");
  });

  it("agrees with the server schema on a spread of valid and invalid emails", () => {
    const samples = [
      "reader@example.com",
      "first.last+tag@sub.example.co.uk",
      "a@b.io",
      "",
      "no-at-sign",
      "two@@example.com",
      "space in@example.com",
      "dots..double@example.com",
      ".leading@example.com",
      "user@nodot",
      "user@example.c",
      "user@-bad.com",
    ];
    for (const sample of samples) {
      const email = normalizeNewsletterEmail(sample);
      const server = newsletterSubscribeSchema.safeParse({ email }).success;
      expect(isPlausibleEmail(email), JSON.stringify(sample)).toBe(server);
    }
  });

  it("uses the same error text as the server schema", () => {
    const result = newsletterSubscribeSchema.safeParse({ email: "nope" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(NEWSLETTER_EMAIL_ERROR);
    }
  });

  it("only passes internal paths as the source page", () => {
    expect(normalizeSourcePage("/peptides/semaglutide")).toBe("/peptides/semaglutide");
    expect(normalizeSourcePage("//evil.example/x")).toBe("/");
    expect(normalizeSourcePage("https://evil.example")).toBe("/");
    expect(normalizeSourcePage(null)).toBe("/");
    expect(normalizeSourcePage(undefined)).toBe("/");
    expect(normalizeSourcePage(`/${"a".repeat(600)}`)).toHaveLength(500);
  });
});
