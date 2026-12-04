import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { generate } from "otplib";
import { ADMIN_SESSION_COOKIE_NAME } from "@/lib/admin/session";

interface DevAdminFixture {
  email: string;
  password: string;
  totpSecret: string;
}

const FIXTURE_PATH = path.join(process.cwd(), "e2e", ".fixtures", "admin.json");

function loadDevAdminFixture(): DevAdminFixture {
  if (!existsSync(FIXTURE_PATH)) {
    throw new Error(
      `Missing ${FIXTURE_PATH}. Run "pnpm create-admin -- --dev-fixture" before running admin Playwright tests.`,
    );
  }
  const raw = readFileSync(FIXTURE_PATH, "utf8");
  const parsed = JSON.parse(raw) as Partial<DevAdminFixture>;
  if (!parsed.email || !parsed.password || !parsed.totpSecret) {
    throw new Error(`Invalid admin fixture format in ${FIXTURE_PATH}.`);
  }
  return {
    email: parsed.email,
    password: parsed.password,
    totpSecret: parsed.totpSecret,
  };
}

test.describe.configure({ mode: "serial" });

test("robots.txt disallows /admin and /api", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).toContain("Disallow: /admin");
  expect(body).toContain("Disallow: /api");
});

test("/admin and /api/admin/* are protected without a session", async ({
  page,
  request,
}) => {
  // Unauthenticated /api/admin/session returns 401 JSON
  const apiRes = await request.get("/api/admin/session");
  expect(apiRes.status()).toBe(401);
  expect(apiRes.headers()["x-robots-tag"]).toContain("noindex");

  // Unauthenticated /admin redirects to /admin/login
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("Admin sign in");

  // Login page has noindex metadata and excludes public site chrome
  const robotsMeta = page.locator('meta[name="robots"]');
  await expect(robotsMeta).toHaveAttribute("content", /noindex/i);
  await expect(page.locator("footer")).toHaveCount(0);

  // Unauthenticated deep admin route preserves safe next param
  await page.goto("/admin/peptides");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fpeptides$/);
});

test("wrong password and unknown email are rejected with the same generic error", async ({
  page,
}) => {
  const fixture = loadDevAdminFixture();

  await page.goto("/admin/login");
  await page.getByLabel(/Email/i).fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill("definitely-the-wrong-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();

  const wrongPasswordAlert = page.getByTestId("login-error");
  await expect(wrongPasswordAlert).toBeVisible();
  const wrongPasswordText = (await wrongPasswordAlert.textContent())?.trim();
  expect(wrongPasswordText).toBeTruthy();

  // Unknown email produces the exact same generic error (no user enumeration)
  await page.goto("/admin/login");
  await page.getByLabel(/Email/i).fill("nonexistent-user@localhost.test");
  await page.getByLabel("Password", { exact: true }).fill("some-arbitrary-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();

  const unknownEmailAlert = page.getByTestId("login-error");
  await expect(unknownEmailAlert).toBeVisible();
  await expect(unknownEmailAlert).toHaveText(wrongPasswordText ?? "");
});

test("admin logs in with password alone, views computed dashboard, and logs out", async ({
  page,
  context,
}) => {
  const fixture = loadDevAdminFixture();
  const consoleErrors: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(error.message);
  });

  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/admin/login");

  // Email + password is enough (no authenticator code)
  await page.getByLabel(/Email/i).fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  // Lands on Dashboard
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");
  await expect(page.getByTestId("admin-email")).toHaveText(fixture.email);

  // Dashboard has noindex metadata
  const robotsMeta = page.locator('meta[name="robots"]');
  await expect(robotsMeta).toHaveAttribute("content", /noindex/i);

  // Session cookie has httpOnly, sameSite Lax, and ~8h expiry
  const cookies = await context.cookies();
  const sessionCookie = cookies.find(
    (c) => c.name === ADMIN_SESSION_COOKIE_NAME,
  );
  expect(sessionCookie).toBeDefined();
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.sameSite).toBe("Lax");
  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSec = (sessionCookie?.expires ?? 0) - nowSec;
  expect(ttlSec).toBeGreaterThan(7 * 60 * 60);
  expect(ttlSec).toBeLessThanOrEqual(8 * 60 * 60 + 60);

  // Authenticated /api/admin/session returns 200 with admin email
  const authedApi = await page.evaluate(async () => {
    const res = await fetch("/api/admin/session");
    return { status: res.status, data: await res.json() };
  });
  expect(authedApi.status).toBe(200);
  expect(authedApi.data.authenticated).toBe(true);
  expect(authedApi.data.email).toBe(fixture.email);

  // Computed dashboard sections & seeded numbers render
  await expect(
    page.getByRole("heading", { name: "Counts per collection" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Pages due for re-review/i }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Drafts" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Newest messages" }),
  ).toBeVisible();

  const peptidesCountText = await page
    .getByTestId("collection-count-peptides")
    .textContent();
  expect(Number(peptidesCountText?.trim())).toBeGreaterThanOrEqual(1);

  // Seeded pages without lastReviewed display as "Never reviewed"
  await expect(page.getByText("Never reviewed").first()).toBeVisible();

  // WCAG 2.1 AA accessibility check at 1280px
  const axeResults = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const seriousOrCritical = axeResults.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(seriousOrCritical).toEqual([]);

  // Mobile 375px check: zero horizontal overflow and drawer opens/closes
  await page.setViewportSize({ width: 375, height: 812 });
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(hasOverflow).toBe(false);

  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await expect(
    page.getByRole("dialog", { name: "Admin navigation drawer" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Admin navigation drawer" }),
  ).toHaveCount(0);

  // Log out
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);

  // Visiting /admin after logout redirects back to login
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);

  // /api/admin/session rejects after logout
  const postLogoutRes = await page.request.get("/api/admin/session");
  expect(postLogoutRes.status()).toBe(401);

  expect(consoleErrors).toEqual([]);
});

test("admin logs in with an authenticator code alone", async ({ page }) => {
  const fixture = loadDevAdminFixture();

  await page.goto("/admin/login");
  await page.getByLabel(/Email/i).fill(fixture.email);
  await page
    .getByLabel(/Authenticator code/i)
    .fill(await generate({ secret: fixture.totpSecret }));
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByTestId("admin-email")).toHaveText(fixture.email);

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
});
