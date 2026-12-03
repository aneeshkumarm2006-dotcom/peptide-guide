import { existsSync } from "node:fs";
import { readdir, unlink } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import { buildFormRateLimitKey } from "@/lib/forms/rate-limit";
import { MessageModel, RateLimitModel } from "@/lib/models/operations";
import { loadLocalEnv } from "@/scripts/seed/load-env";

loadLocalEnv();

const S6C_AXE_AND_OVERFLOW_ROUTES = [
  "/about",
  "/methodology",
  "/editorial-policy",
  "/medical-disclaimer",
  "/reviewers",
  "/authors/editorial-team",
  "/contact",
  "/privacy",
  "/terms",
  "/faq",
  "/corrections",
  "/newsletter/confirm",
  "/newsletter/confirm/unsubscribe",
] as const;

test.describe("Stage 6c trust, utility, search dialog, 404, and newsletter templates", () => {
  test("trust pages render real copy, Davnoot ownership, D2 honest empty reviewer state, and author profile without fake credentials or photo", async ({
    page,
  }) => {
    // /about
    await page.goto("/about");
    await expect(page.locator("body")).toContainText("Davnoot");
    await expect(page.locator("body")).toContainText(
      /We do not sell peptides, list sellers, clinics, or pharmacies/i,
    );

    // /methodology
    await page.goto("/methodology");
    await expect(page.locator("body")).toContainText("Grade A");
    await expect(page.locator("body")).toContainText("Grade D");
    await expect(page.locator("body")).toContainText(/6 months/i);
    await expect(page.locator("body")).toContainText(/7 days/i);

    // /editorial-policy
    await page.goto("/editorial-policy");
    await expect(page.locator("body")).toContainText(/Use of AI tools/i);
    await expect(page.locator("body")).toContainText(/Medical review workflow/i);
    await expect(page.locator("body")).toContainText(/Corrections policy/i);

    // /medical-disclaimer
    await page.goto("/medical-disclaimer");
    await expect(page.locator("body")).toContainText(/Maths, not prescriptions/i);
    await expect(page.locator("body")).toContainText(/18 and over/i);

    // /reviewers — honest D2 appointment empty state, no fake people
    await page.goto("/reviewers");
    await expect(page.getByTestId("reviewers-empty-state")).toBeVisible();
    await expect(page.getByTestId("reviewers-empty-state")).toContainText(
      /no licensed clinician/i,
    );
    const authorLink = page
      .getByRole("link", { name: "My Peptide Guide editorial team" })
      .first();
    await expect(authorLink).toBeVisible();
    await authorLink.click();

    // /authors/editorial-team — no photo, no fake credentials, real DB-backed authored pages
    await expect(page).toHaveURL(/\/authors\/editorial-team$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "My Peptide Guide editorial team",
    );
    await expect(page.locator("main img:visible")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(/Licence /);
    await expect(page.getByTestId("person-contribution-count")).toContainText(
      /[1-9]\d* published page/i,
    );
    await expect(
      page.getByRole("link", { name: /Semaglutide/i }).first(),
    ).toBeVisible();
  });

  test("privacy and terms carry plain disclosures without exposing the internal legal-review flag publicly", async ({
    page,
  }) => {
    await page.goto("/privacy");
    await expect(page.locator("body")).toContainText("Davnoot");
    await expect(page.locator("body")).toContainText(/180-day/i);
    await expect(page.locator("body")).toContainText(/Cloudflare Turnstile/i);
    await expect(page.locator("body")).toContainText(/Vercel Analytics/i);
    await expect(page.locator("body")).toContainText(
      /only after you give explicit consent/i,
    );
    await expect(page.locator("body")).not.toContainText(
      "Draft pending legal review",
    );

    await page.goto("/terms");
    await expect(page.locator("body")).toContainText("Davnoot");
    await expect(page.locator("body")).toContainText(/18 years or older/i);
    await expect(page.locator("body")).toContainText(/Maths, not prescriptions/i);
    await expect(page.locator("body")).not.toContainText(
      "Draft pending legal review",
    );
  });

  test("FAQ, corrections honest empty state, and pre-filled contact / error-report form UI work cleanly", async ({
    page,
  }) => {
    // /faq
    await page.goto("/faq");
    const firstSummary = page.locator(".faq-list summary").first();
    await expect(firstSummary).toBeVisible();
    await firstSummary.click();
    await expect(page.locator(".faq-list details").first()).toHaveAttribute(
      "open",
      "",
    );

    // /corrections honest empty state
    await page.goto("/corrections");
    await expect(page.getByTestId("corrections-empty-state")).toBeVisible();
    await expect(page.getByTestId("corrections-empty-state")).toContainText(
      /No published corrections yet/i,
    );

    // /contact pre-filled via Report an error link query params
    const s6cTestIp = `198.51.100.${50 + (Math.floor(Math.random() * 100) % 100)}`;
    const devMailDir = path.join(process.cwd(), ".dev-mail");
    const beforeMail = existsSync(devMailDir) ? await readdir(devMailDir) : [];

    try {
      await page.setExtraHTTPHeaders({ "x-forwarded-for": s6cTestIp });
      await page.goto("/contact?type=error&page=%2Fpeptides%2Fsemaglutide");
      const errorRadio = page.getByRole("radio", { name: /Report an error/i });
      await expect(errorRadio).toHaveAttribute("aria-checked", "true");
      await expect(page.getByLabel(/Page URL/i)).toHaveValue(
        "/peptides/semaglutide",
      );

      // Validation catches missing email & short message
      await page.getByRole("button", { name: /Send error report/i }).click();
      await expect(page.getByText(/Valid email is required/i)).toBeVisible();
      await expect(
        page.getByText(/Message must be at least 10 characters/i),
      ).toBeVisible();

      // Valid entry submits cleanly via Stage 7 Server Action + Turnstile
      const contactForm = page.getByTestId("contact-form");
      await contactForm
        .getByLabel(/Email address/i)
        .fill("s6c-check@example.com");
      await contactForm
        .getByLabel(/What needs correcting/i)
        .fill("Checking the error-report form submission flow.");
      await contactForm
        .getByRole("button", { name: /Send error report/i })
        .click();
      await expect(page.getByTestId("contact-form-status")).toContainText(
        /error report has been logged for editorial review/i,
        { timeout: 15_000 },
      );
    } finally {
      if (process.env.MONGODB_URI) {
        if (mongoose.connection.readyState === 0) {
          await mongoose.connect(process.env.MONGODB_URI);
        }
        await MessageModel.deleteMany({ email: "s6c-check@example.com" });
        await RateLimitModel.deleteOne({
          key: buildFormRateLimitKey("contact", s6cTestIp),
        });
        await mongoose.disconnect();
      }
      if (existsSync(devMailDir)) {
        const afterMail = await readdir(devMailDir);
        const beforeSet = new Set(beforeMail);
        for (const name of afterMail) {
          if (!beforeSet.has(name) && name.includes("inbox@mypeptideguide.local")) {
            await unlink(path.join(devMailDir, name)).catch(() => {});
          }
        }
      }
    }
  });

  test("header search dialog opens via button and Ctrl+K, navigates by keyboard, closes on Escape, and passes axe", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/about");
    await page.waitForLoadState("networkidle");

    // 1. Open with Ctrl+K shortcut
    await page.keyboard.press("Control+k");
    const dialog = page.getByTestId("header-search-dialog");
    await expect(dialog).toBeVisible();

    const searchInput = dialog.getByRole("combobox");
    await expect(searchInput).toBeFocused();

    // Axe WCAG 2.1 AA check while dialog is open
    const openAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      openAxe.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      ),
    ).toEqual([]);

    // Escape closes dialog
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // 2. Open via header trigger button, search, and navigate via Enter
    const trigger = page.getByTestId("header-search-trigger");
    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(searchInput).toBeFocused();

    await searchInput.fill("sema");
    const listbox = dialog.getByRole("listbox", { name: "Search results" });
    await expect(listbox).toBeVisible();
    await expect(
      listbox.getByRole("option").filter({ hasText: "Semaglutide" }).first(),
    ).toBeVisible();

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/peptides\/semaglutide$/);
    await expect(dialog).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
  });

  test("custom 404 renders search, popular links, one H1, and single site chrome for top-level and nested missing routes", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Top-level unmatched route (app/not-found.tsx)
    const rootRes = await page.goto("/this-page-does-not-exist-404");
    expect(rootRes?.status()).toBe(404);
    await expect(page.locator("header")).toHaveCount(1);
    await expect(page.locator("footer")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(/We could not find that page/i);
    await expect(
      page.getByRole("combobox", { name: /Search My Peptide Guide/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Peptide index/i }).first(),
    ).toBeVisible();

    const axe404 = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      axe404.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      ),
    ).toEqual([]);

    // Nested notFound() route (app/(site)/not-found.tsx) — must not duplicate header/footer
    const nestedRes = await page.goto("/peptides/nonexistent-compound-xyz");
    expect(nestedRes?.status()).toBe(404);
    await expect(page.locator("header")).toHaveCount(1);
    await expect(page.locator("footer")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);

    // Nonexistent reviewer profile returns 404
    const reviewerRes = await page.goto("/reviewers/nonexistent-reviewer");
    expect(reviewerRes?.status()).toBe(404);
    await expect(page.locator("h1")).toHaveCount(1);

    expect(pageErrors).toEqual([]);
  });

  test("newsletter confirm and unsubscribe pages render all UI states with noindex and no duplicate footer sign-up", async ({
    page,
  }) => {
    await page.goto("/newsletter/confirm");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/i,
    );
    await expect(page.locator("#footer-newsletter")).toHaveCount(0);
    await expect(page.getByTestId("newsletter-confirm-state")).toHaveAttribute(
      "data-state",
      "pending",
    );

    await page.goto("/newsletter/confirm?status=confirmed");
    await expect(page.getByTestId("newsletter-confirm-state")).toHaveAttribute(
      "data-state",
      "confirmed",
    );

    await page.goto("/newsletter/confirm?status=already-confirmed");
    await expect(page.getByTestId("newsletter-confirm-state")).toHaveAttribute(
      "data-state",
      "already-confirmed",
    );

    await page.goto("/newsletter/confirm?status=expired");
    await expect(page.getByTestId("newsletter-confirm-state")).toHaveAttribute(
      "data-state",
      "expired",
    );

    // Unsubscribe states (signed token flow is verified end-to-end in forms-newsletter.spec.ts)
    await page.goto("/newsletter/confirm/unsubscribe");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/i,
    );
    await expect(page.locator("#footer-newsletter")).toHaveCount(0);
    await expect(
      page.getByTestId("newsletter-unsubscribe-state"),
    ).toHaveAttribute("data-state", "invalid");

    await page.goto("/newsletter/confirm/unsubscribe?status=unsubscribed");
    await expect(
      page.getByTestId("newsletter-unsubscribe-state"),
    ).toHaveAttribute("data-state", "unsubscribed");

    await page.goto("/newsletter/confirm/unsubscribe?status=invalid");
    await expect(
      page.getByTestId("newsletter-unsubscribe-state"),
    ).toHaveAttribute("data-state", "invalid");
  });

  test("all S6c pages pass WCAG 2.1 AA axe scan and have zero horizontal overflow at 375 px", async ({
    page,
  }) => {
    for (const routePath of S6C_AXE_AND_OVERFLOW_ROUTES) {
      await page.setViewportSize({ width: 1280, height: 860 });
      const res = await page.goto(routePath);
      expect(res?.status()).toBe(200);
      await page.waitForLoadState("networkidle");

      const axeResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const seriousOrCritical = axeResults.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        seriousOrCritical,
        `Axe issues on ${routePath}:\n${JSON.stringify(seriousOrCritical, null, 2)}`,
      ).toEqual([]);

      await page.setViewportSize({ width: 375, height: 812 });
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(
        hasOverflow,
        `Unexpected horizontal overflow at 375px on ${routePath}`,
      ).toBe(false);
    }
  });
});
