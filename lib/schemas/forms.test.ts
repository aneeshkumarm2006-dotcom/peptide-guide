import { describe, expect, it } from "vitest";
import {
  confirmTokenSchema,
  contactSubmissionSchema,
  extractReferringPagePath,
  newsletterSubscribeSchema,
  sanitizePageUrlInput,
  signedUnsubscribeTokenSchema,
} from "@/lib/schemas/forms";

describe("Stage 7 form Zod schemas & referrer helpers", () => {
  describe("contactSubmissionSchema", () => {
    it("accepts a valid general enquiry and normalizes email & optional blank fields", () => {
      const result = contactSubmissionSchema.safeParse({
        kind: "contact",
        name: "  Alex Reader  ",
        email: "  Alex.Reader@Example.COM ",
        pageUrl: "   ",
        subject: "",
        body: "Found a clear explanation of reconstitution units, thanks.",
        website: "",
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe("alex.reader@example.com");
        expect(result.data.name).toBe("Alex Reader");
        expect(result.data.pageUrl).toBeUndefined();
        expect(result.data.subject).toBeUndefined();
        expect(result.data.kind).toBe("contact");
      }
    });

    it("accepts an error report with an internal page path or full http(s) URL", () => {
      const internal = contactSubmissionSchema.safeParse({
        kind: "error-report",
        email: "clinician@example.org",
        pageUrl: "/peptides/semaglutide?ref=toc",
        subject: "Error report: /peptides/semaglutide",
        body: "PMID citation on the dosing section points to an older abstract.",
      });
      expect(internal.success).toBe(true);

      const fullUrl = contactSubmissionSchema.safeParse({
        kind: "error-report",
        email: "clinician@example.org",
        pageUrl: "https://example.org/tools/legal-status",
        body: "The checked date needs updating after the latest notice.",
      });
      expect(fullUrl.success).toBe(true);
    });

    it("rejects invalid email, short message body, and unsafe pageUrl schemes", () => {
      const badEmail = contactSubmissionSchema.safeParse({
        kind: "contact",
        email: "not-an-email",
        body: "This message is easily longer than ten characters.",
      });
      expect(badEmail.success).toBe(false);

      const shortBody = contactSubmissionSchema.safeParse({
        kind: "contact",
        email: "reader@example.com",
        body: "Too short",
      });
      expect(shortBody.success).toBe(false);

      const protoRelative = contactSubmissionSchema.safeParse({
        kind: "error-report",
        email: "reader@example.com",
        pageUrl: "//evil.example/phish",
        body: "Trying to inject a protocol-relative page URL.",
      });
      expect(protoRelative.success).toBe(false);

      const jsScheme = contactSubmissionSchema.safeParse({
        kind: "error-report",
        email: "reader@example.com",
        pageUrl: "javascript:alert(1)",
        body: "Trying to inject a javascript scheme into pageUrl.",
      });
      expect(jsScheme.success).toBe(false);
    });
  });

  describe("newsletterSubscribeSchema", () => {
    it("normalizes email and validates internal sourcePage and placement", () => {
      const res = newsletterSubscribeSchema.safeParse({
        email: "  Subscriber@Example.NET ",
        sourcePage: "/news",
        placement: "popup",
        website: "",
        turnstileToken: "token-value",
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.email).toBe("subscriber@example.net");
        expect(res.data.sourcePage).toBe("/news");
        expect(res.data.placement).toBe("popup");
      }
    });

    it("rejects invalid email and non-internal sourcePage", () => {
      expect(
        newsletterSubscribeSchema.safeParse({
          email: "bad@",
        }).success,
      ).toBe(false);

      expect(
        newsletterSubscribeSchema.safeParse({
          email: "reader@example.com",
          sourcePage: "https://external.example/page",
        }).success,
      ).toBe(false);

      expect(
        newsletterSubscribeSchema.safeParse({
          email: "reader@example.com",
          sourcePage: "//evil.example/page",
        }).success,
      ).toBe(false);
    });
  });

  describe("token schemas & referrer path extraction", () => {
    it("validates confirmation and signed unsubscribe token formats", () => {
      expect(confirmTokenSchema.safeParse("abcDEF0123456789_-xyz").success).toBe(
        true,
      );
      expect(confirmTokenSchema.safeParse("short").success).toBe(false);
      expect(confirmTokenSchema.safeParse("bad token with spaces!").success).toBe(
        false,
      );

      expect(
        signedUnsubscribeTokenSchema.safeParse(
          "a1b2c3d4e5f60708090a0b0c0d0e0f10.signaturePart1234567890",
        ).success,
      ).toBe(true);
      expect(
        signedUnsubscribeTokenSchema.safeParse("missing-dot-signature-123456789012345")
          .success,
      ).toBe(false);
    });

    it("extracts same-origin referring paths and excludes /contact, /admin, /newsletter, and cross-origin URLs", () => {
      expect(
        extractReferringPagePath(
          "http://localhost:3100/peptides/semaglutide?tab=dosing",
          "http://localhost:3100",
        ),
      ).toBe("/peptides/semaglutide?tab=dosing");

      expect(
        extractReferringPagePath(
          "http://localhost:3100/contact?type=error",
          "http://localhost:3100",
        ),
      ).toBe("");

      expect(
        extractReferringPagePath(
          "http://localhost:3100/admin/messages",
          "http://localhost:3100",
        ),
      ).toBe("");

      expect(
        extractReferringPagePath(
          "https://other-site.example/peptides/semaglutide",
          "http://localhost:3100",
        ),
      ).toBe("");

      expect(sanitizePageUrlInput("/tools/reconstitution-calculator")).toBe(
        "/tools/reconstitution-calculator",
      );
      expect(sanitizePageUrlInput("data:text/html,hi")).toBeUndefined();
    });
  });
});
