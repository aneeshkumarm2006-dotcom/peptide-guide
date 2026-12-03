import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import { generate } from "otplib";
import { loadLocalEnv } from "@/scripts/seed/load-env";
import {
  MessageModel,
  RateLimitModel,
  SubscriberModel,
} from "@/lib/models/operations";
import { buildFormRateLimitKey } from "@/lib/forms/rate-limit";
import {
  MPG_NL_CLOSED_MAX_AGE_SECONDS,
  MPG_NL_COOKIE_NAME,
} from "@/lib/newsletter/cookie";
import { CONFIRM_TOKEN_TTL_MS } from "@/lib/newsletter/tokens";

loadLocalEnv();

const DEV_MAIL_DIR = path.join(process.cwd(), ".dev-mail");
const ADMIN_FIXTURE_PATH = path.join(
  process.cwd(),
  "e2e",
  ".fixtures",
  "admin.json",
);

interface DevMailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  createdAt: string;
}

async function ensureDb(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is required for Stage 7 E2E verification.");
  }
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }
}

async function listDevMailFilesMatching(needle: string): Promise<string[]> {
  if (!existsSync(DEV_MAIL_DIR)) return [];
  const entries = await readdir(DEV_MAIL_DIR);
  return entries
    .filter((name) => name.endsWith(".json") && name.includes(needle))
    .sort()
    .map((name) => path.join(DEV_MAIL_DIR, name));
}

async function waitForDevMailForRecipient(
  recipientSlug: string,
  previousCount = 0,
): Promise<{ filePath: string; payload: DevMailPayload }> {
  let matchedPath = "";
  await expect
    .poll(
      async () => {
        const files = await listDevMailFilesMatching(recipientSlug);
        if (files.length > previousCount) {
          matchedPath = files[files.length - 1] ?? "";
          return true;
        }
        return false;
      },
      { timeout: 10_000 },
    )
    .toBe(true);

  const raw = await readFile(matchedPath, "utf8");
  return { filePath: matchedPath, payload: JSON.parse(raw) as DevMailPayload };
}

test.afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test.describe("Stage 7: Newsletter popup behavior & accessibility", () => {
  test("opens after 5 s via Playwright clock API, uses non-H1 heading, traps/restores focus, closes on Esc, and sets 30-day mpg_nl cookie", async ({
    page,
    context,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.clock.install();
    await page.goto("/about");
    await page.waitForFunction(
      () => document.documentElement.dataset.nlPopupArmed === "true",
    );

    const popup = page.getByTestId("newsletter-popup");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(popup).toHaveCount(0);

    // Focus a trigger link before the 5s timer fires so we can confirm focus returns on close.
    const navLink = page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Peptides" });
    await navLink.focus();
    await expect(navLink).toBeFocused();

    // Still closed before 5 seconds
    await page.clock.runFor(4_500);
    await expect(popup).toHaveCount(0);

    // Opens once 5 seconds elapse
    await page.clock.runFor(600);
    await expect(popup).toBeVisible();

    // Popup title must NOT be an H1 (strictly one H1 on the page)
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(popup.locator("h1")).toHaveCount(0);
    await expect(popup.locator("h2")).toHaveText("One clear email a month.");
    await expect(
      popup.getByRole("link", { name: /privacy policy/i }),
    ).toHaveAttribute("href", "/privacy");

    // Focus trap: Tab cycles strictly inside the dialog
    const closeBtn = page.getByTestId("newsletter-popup-close");
    await expect(closeBtn).toBeFocused();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      const focusedInsidePopup = await page.evaluate(() => {
        const dialog = document.querySelector('[data-testid="newsletter-popup"]');
        return Boolean(dialog && dialog.contains(document.activeElement));
      });
      expect(focusedInsidePopup).toBe(true);
    }

    // Passes WCAG 2.1 AA while open
    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      axeResults.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      ),
    ).toEqual([]);

    // Esc closes popup, restores previous focus, and sets 30-day mpg_nl=closed cookie
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);
    await expect(navLink).toBeFocused();

    const cookies = await context.cookies();
    const nlCookie = cookies.find((c) => c.name === MPG_NL_COOKIE_NAME);
    expect(nlCookie?.value).toBe("closed");
    const nowSec = Math.floor(Date.now() / 1000);
    const remainingSec = (nlCookie?.expires ?? 0) - nowSec;
    expect(remainingSec).toBeGreaterThan(MPG_NL_CLOSED_MAX_AGE_SECONDS - 120);
    expect(remainingSec).toBeLessThanOrEqual(
      MPG_NL_CLOSED_MAX_AGE_SECONDS + 120,
    );

    // Reloading after close does not reopen the popup
    await page.goto("/peptides");
    await page.clock.runFor(10_000);
    await expect(popup).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test("close button dismisses popup and persists mpg_nl=closed cookie", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.clock.install();
    await page.goto("/methodology");
    await page.waitForFunction(
      () => document.documentElement.dataset.nlPopupArmed === "true",
    );

    await page.clock.runFor(5_200);
    const popup = page.getByTestId("newsletter-popup");
    await expect(popup).toBeVisible();

    await page.getByTestId("newsletter-popup-close").click();
    await expect(popup).toHaveCount(0);

    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === MPG_NL_COOKIE_NAME)?.value).toBe(
      "closed",
    );
  });

  test("mobile bottom sheet stays <= 40% of viewport height at 375x812 and 375x667 with zero overflow and passes axe", async ({
    page,
  }) => {
    await page.clock.install();

    for (const viewport of [
      { width: 375, height: 812 },
      { width: 375, height: 667 },
    ]) {
      await page.context().clearCookies();
      await page.setViewportSize(viewport);
      await page.goto("/about");
      await page.waitForFunction(
        () => document.documentElement.dataset.nlPopupArmed === "true",
      );

      await page.clock.runFor(5_200);
      const popup = page.getByTestId("newsletter-popup");
      await expect(popup).toBeVisible();

      const box = await popup.boundingBox();
      expect(box).not.toBeNull();
      expect(
        box!.height,
        `Mobile popup height (${box!.height}px) exceeded 40% of ${viewport.height}px`,
      ).toBeLessThanOrEqual(viewport.height * 0.4 + 0.5);
      // Anchored at the bottom edge of the viewport
      expect(
        Math.abs(box!.y + box!.height - viewport.height),
      ).toBeLessThanOrEqual(2);

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(hasOverflow).toBe(false);

      const axeResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(
        axeResults.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        ),
      ).toEqual([]);
    }
  });

  test("waits while a visitor is typing in a calculator and opens after they finish", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.clock.install();
    await page.goto("/tools/reconstitution-calculator");
    await page.waitForFunction(
      () => document.documentElement.dataset.nlPopupArmed === "true",
    );

    const popup = page.getByTestId("newsletter-popup");
    const vialInput = page.getByLabel("Vial amount");
    await vialInput.click();
    await vialInput.fill("10");

    // Advance past 5 s while still focused & typing in the calculator -> must stay hidden
    await page.clock.runFor(3_000);
    await vialInput.fill("15");
    await page.clock.runFor(3_000);
    await expect(popup).toHaveCount(0);

    // Move focus out of the calculator and let idle window pass -> now opens
    await page.locator("h1").click();
    await page.clock.runFor(5_000);
    await expect(popup).toBeVisible();
  });

  test("never opens on /admin/login or authenticated /admin dashboard", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/admin/login");
    await page.clock.runFor(12_000);
    await expect(page.getByTestId("newsletter-popup")).toHaveCount(0);

    if (existsSync(ADMIN_FIXTURE_PATH)) {
      const fixture = JSON.parse(readFileSync(ADMIN_FIXTURE_PATH, "utf8")) as {
        email: string;
        password: string;
        totpSecret: string;
      };
      await page.getByLabel(/Email/i).fill(fixture.email);
      await page.getByLabel(/Password/i).fill(fixture.password);
      await page.getByRole("button", { name: "Continue" }).click();
      const totpInput = page.getByLabel(/Authenticator code/i);
      await expect(totpInput).toBeVisible();
      const code = await generate({ secret: fixture.totpSecret });
      await totpInput.fill(code);
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page).toHaveURL(/\/admin$/);

      await page.clock.runFor(12_000);
      await expect(page.getByTestId("newsletter-popup")).toHaveCount(0);
    }
  });
});

test.describe("Stage 7: Double opt-in newsletter & contact rate limiting", () => {
  test("subscribe on /news -> read confirm link from .dev-mail -> confirm -> single-use check -> signed unsubscribe", async ({
    page,
    context,
  }) => {
    await ensureDb();
    const runId = `${Date.now()}-${Math.floor(Math.random() * 100_000)}`;
    const testEmail = `nl-e2e-${runId}@example.com`;
    const testIp = `198.51.100.${10 + (Math.floor(Math.random() * 180) % 180)}`;
    const createdMailFiles: string[] = [];

    try {
      await page.setExtraHTTPHeaders({ "x-forwarded-for": testIp });
      await page.goto("/news");

      // Subscribe using the permanent /news sign-up box
      const newsBox = page.getByTestId("news-newsletter-box");
      await newsBox.getByLabel("Email address").fill(testEmail);
      await newsBox.getByRole("button", { name: /Subscribe/i }).click();

      await expect(page.getByTestId("news-newsletter-status")).toContainText(
        /Check your inbox/i,
        { timeout: 15_000 },
      );

      // mpg_nl=subscribed cookie is set
      const cookies = await context.cookies();
      expect(cookies.find((c) => c.name === MPG_NL_COOKIE_NAME)?.value).toBe(
        "subscribed",
      );

      // Verify subscriber saved as pending with 48h expiry
      const pendingDoc = await SubscriberModel.findOne({
        email: testEmail,
      }).lean();
      expect(pendingDoc).not.toBeNull();
      expect(pendingDoc?.status).toBe("pending");
      expect(pendingDoc?.confirmToken).toBeTruthy();
      expect(pendingDoc?.confirmTokenExpiresAt).toBeInstanceOf(Date);
      const ttlMs =
        pendingDoc!.confirmTokenExpiresAt!.getTime() -
        pendingDoc!.createdAt.getTime();
      expect(ttlMs).toBeGreaterThan(CONFIRM_TOKEN_TTL_MS - 60_000);
      expect(ttlMs).toBeLessThanOrEqual(CONFIRM_TOKEN_TTL_MS + 60_000);

      // Read confirmation email from .dev-mail
      const mail = await waitForDevMailForRecipient(testEmail);
      createdMailFiles.push(mail.filePath);
      expect(mail.payload.subject).toContain("Confirm your My Peptide Guide");
      expect(mail.payload.html).toContain("#0E5A7A");
      expect(mail.payload.text).toContain("/newsletter/confirm?token=");
      expect(mail.payload.text).toContain(
        "/newsletter/confirm/unsubscribe?token=",
      );

      const confirmMatch = mail.payload.text.match(
        /https?:\/\/[^\s]+\/newsletter\/confirm\?token=([A-Za-z0-9_%-]+)/,
      );
      const unsubMatch = mail.payload.text.match(
        /https?:\/\/[^\s]+\/newsletter\/confirm\/unsubscribe\?token=([A-Za-z0-9_.%-]+)/,
      );
      expect(confirmMatch).not.toBeNull();
      expect(unsubMatch).not.toBeNull();

      const confirmPath = new URL(confirmMatch![0]).pathname + new URL(confirmMatch![0]).search;
      const unsubPath = new URL(unsubMatch![0]).pathname + new URL(unsubMatch![0]).search;

      // 1. Open confirmation link -> confirmed
      await page.goto(confirmPath);
      await expect(page.getByTestId("newsletter-confirm-state")).toHaveAttribute(
        "data-state",
        "confirmed",
        { timeout: 10_000 },
      );

      const confirmedDoc = await SubscriberModel.findOne({
        email: testEmail,
      }).lean();
      expect(confirmedDoc?.status).toBe("confirmed");
      expect(confirmedDoc?.confirmedAt).toBeInstanceOf(Date);
      expect(confirmedDoc?.confirmToken).toBeNull();

      // 2. Single-use token check: visiting the same link again reports invalid/expired
      await page.goto(confirmPath);
      await expect(page.getByTestId("newsletter-confirm-state")).toHaveAttribute(
        "data-state",
        "expired",
        { timeout: 10_000 },
      );

      // 3. Tampered unsubscribe token is rejected
      await page.goto(`${unsubPath}tampered`);
      await expect(
        page.getByTestId("newsletter-unsubscribe-state"),
      ).toHaveAttribute("data-state", "invalid", { timeout: 10_000 });

      // 4. Real signed unsubscribe link -> confirm -> unsubscribed
      await page.goto(unsubPath);
      await expect(
        page.getByTestId("newsletter-unsubscribe-state"),
      ).toHaveAttribute("data-state", "confirm", { timeout: 10_000 });
      await page.getByRole("button", { name: "Confirm unsubscribe" }).click();
      await expect(
        page.getByTestId("newsletter-unsubscribe-state"),
      ).toHaveAttribute("data-state", "unsubscribed", { timeout: 10_000 });

      const unsubDoc = await SubscriberModel.findOne({
        email: testEmail,
      }).lean();
      expect(unsubDoc?.status).toBe("unsubscribed");
      expect(unsubDoc?.unsubscribedAt).toBeInstanceOf(Date);
    } finally {
      await SubscriberModel.deleteOne({ email: testEmail });
      await RateLimitModel.deleteOne({
        key: buildFormRateLimitKey("newsletter", testIp),
      });
      for (const filePath of createdMailFiles) {
        await unlink(filePath).catch(() => {});
      }
    }
  });

  test("footer sign-up box submits and writes a double opt-in email to .dev-mail", async ({
    page,
  }) => {
    await ensureDb();
    const runId = `${Date.now()}-${Math.floor(Math.random() * 100_000)}`;
    const testEmail = `footer-nl-${runId}@example.com`;
    const testIp = `198.51.100.${200 + (Math.floor(Math.random() * 40) % 40)}`;
    const createdMailFiles: string[] = [];

    try {
      // Suppress popup so footer interaction stays uncluttered
      await page.context().addCookies([
        {
          name: MPG_NL_COOKIE_NAME,
          value: "closed",
          url: "http://127.0.0.1:3100",
        },
      ]);
      await page.setExtraHTTPHeaders({ "x-forwarded-for": testIp });
      await page.goto("/about");

      const footerBox = page.getByTestId("footer-newsletter-box");
      await footerBox.getByLabel("Email address").fill(testEmail);
      await footerBox.getByRole("button", { name: /Subscribe/i }).click();

      await expect(page.getByTestId("footer-newsletter-status")).toContainText(
        /Check your inbox/i,
        { timeout: 15_000 },
      );

      const mail = await waitForDevMailForRecipient(testEmail);
      createdMailFiles.push(mail.filePath);
      expect(mail.payload.text).toContain("/newsletter/confirm?token=");
    } finally {
      await SubscriberModel.deleteOne({ email: testEmail });
      await RateLimitModel.deleteOne({
        key: buildFormRateLimitKey("newsletter", testIp),
      });
      for (const filePath of createdMailFiles) {
        await unlink(filePath).catch(() => {});
      }
    }
  });

  test("contact and Report an error pre-fill referring page, save to messages, and rate-limit the 6th submission in an hour", async ({
    page,
  }) => {
    await ensureDb();
    const runId = `${Date.now()}-${Math.floor(Math.random() * 100_000)}`;
    const testEmail = `contact-e2e-${runId}@example.com`;
    const testIp = `203.0.113.${20 + (Math.floor(Math.random() * 200) % 200)}`;
    const initialInboxFiles = await listDevMailFilesMatching(
      "inbox@mypeptideguide.local",
    );

    try {
      await page.context().addCookies([
        {
          name: MPG_NL_COOKIE_NAME,
          value: "closed",
          url: "http://127.0.0.1:3100",
        },
      ]);
      await page.setExtraHTTPHeaders({ "x-forwarded-for": testIp });

      // 1a. Clicking footer "Contact" from a public page pre-fills Page URL from referring page
      await page.goto("/methodology");
      await page
        .locator("footer")
        .getByRole("link", { name: "Contact", exact: true })
        .click();
      await expect(page).toHaveURL(/\/contact$/);
      await expect(page.getByLabel(/Page URL/i)).toHaveValue("/methodology");

      // 1b. Clicking footer "Report an error" from a peptide profile pre-fills Page URL
      await page.goto("/peptides/semaglutide");
      await page
        .locator("footer")
        .getByRole("link", { name: "Report an error" })
        .click();
      await expect(page).toHaveURL(
        /\/contact\?type=error&page=%2Fpeptides%2Fsemaglutide$/,
      );
      await expect(page.getByLabel(/Page URL/i)).toHaveValue(
        "/peptides/semaglutide",
      );

      // 2. Submit 5 valid messages -> all 5 succeed and save to MongoDB `messages`
      const form = page.getByTestId("contact-form");
      await form.getByLabel(/Name/i).fill("Stage 7 Tester");
      await form.getByLabel(/Email address/i).fill(testEmail);

      for (let i = 1; i <= 5; i++) {
        const bodyField = form.getByLabel(/What needs correcting/i);
        await bodyField.fill(
          `Stage 7 rate-limit verification message number ${i} (${runId}).`,
        );
        await form.getByRole("button", { name: /Send error report/i }).click();
        await expect(bodyField).toHaveValue("", { timeout: 15_000 });
        await expect(page.getByTestId("contact-form-status")).toContainText(
          /error report has been logged for editorial review/i,
          { timeout: 15_000 },
        );
      }

      const savedCountAfterFive = await MessageModel.countDocuments({
        email: testEmail,
      });
      expect(savedCountAfterFive).toBe(5);

      const savedDoc = await MessageModel.findOne({ email: testEmail }).lean();
      expect(savedDoc?.kind).toBe("error-report");
      expect(savedDoc?.pageUrl).toBe("/peptides/semaglutide");
      expect(savedDoc?.ipHash).toBeTruthy();

      // Stub notification emails landed in .dev-mail
      const latestInboxFiles = await listDevMailFilesMatching(
        "inbox@mypeptideguide.local",
      );
      expect(latestInboxFiles.length).toBeGreaterThan(initialInboxFiles.length);

      // 3. 6th submission inside the same hour is rate-limited
      await form
        .getByLabel(/What needs correcting/i)
        .fill(`Stage 7 sixth message that must be rate limited (${runId}).`);
      await form.getByRole("button", { name: /Send error report/i }).click();

      await expect(page.getByTestId("contact-form-error")).toContainText(
        /Too many submissions/i,
        { timeout: 15_000 },
      );

      // Still strictly 5 messages saved in MongoDB
      const savedCountAfterSix = await MessageModel.countDocuments({
        email: testEmail,
      });
      expect(savedCountAfterSix).toBe(5);
    } finally {
      await MessageModel.deleteMany({ email: testEmail });
      await RateLimitModel.deleteOne({
        key: buildFormRateLimitKey("contact", testIp),
      });
      // Clean up any stub inbox emails generated by this test run
      const afterInboxFiles = await listDevMailFilesMatching(
        "inbox@mypeptideguide.local",
      );
      const initialSet = new Set(initialInboxFiles);
      for (const filePath of afterInboxFiles) {
        if (!initialSet.has(filePath)) {
          await unlink(filePath).catch(() => {});
        }
      }
    }
  });
});
