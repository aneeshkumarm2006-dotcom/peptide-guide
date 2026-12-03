import { expect, test, type APIResponse, type Page } from "@playwright/test";
import { recordCspViolations } from "./helpers/csp";
import { signInAsAdmin } from "./helpers/admin-session";
import { firstDetailHref } from "./helpers/links";

function headerValues(response: APIResponse, name: string): string[] {
  return response
    .headersArray()
    .filter((header) => header.name.toLowerCase() === name.toLowerCase())
    .map((header) => header.value);
}

function directive(policy: string, name: string): string[] {
  const found = policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `));
  return found ? found.split(" ").slice(1) : [];
}

function expectBaselineSecurityHeaders(response: APIResponse): void {
  expect(headerValues(response, "strict-transport-security")).toEqual([
    expect.stringMatching(/^max-age=\d+; includeSubDomains$/),
  ]);
  expect(headerValues(response, "x-content-type-options")).toEqual(["nosniff"]);
  expect(headerValues(response, "referrer-policy")).toEqual([
    "strict-origin-when-cross-origin",
  ]);
  expect(headerValues(response, "permissions-policy")).toEqual([
    expect.stringContaining("camera=()"),
  ]);
  expect(headerValues(response, "x-frame-options")).toEqual(["DENY"]);
}

async function expectNoCspViolations(
  page: Page,
  path: string,
  setup?: () => Promise<void>,
): Promise<void> {
  const csp = await recordCspViolations(page);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  if (setup) {
    await setup();
  }
  expect(await csp.read(), `CSP violations on ${path}`).toEqual([]);
  expect(csp.consoleMessages, `CSP console errors on ${path}`).toEqual([]);
  expect(pageErrors, `uncaught errors on ${path}`).toEqual([]);
}

test.describe("Security headers (S9)", () => {
  test("public pages send the baseline headers and exactly one allowlist CSP", async ({
    request,
    page,
  }) => {
    const profileHref = await firstDetailHref(page, "/peptides", "/peptides/");
    expect(profileHref).not.toBeNull();

    for (const path of [
      "/",
      profileHref as string,
      "/tools/reconstitution-calculator",
      "/glossary",
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expectBaselineSecurityHeaders(response);

      const policies = headerValues(response, "content-security-policy");
      expect(policies, `one CSP on ${path}`).toHaveLength(1);
      const policy = policies[0];
      expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
      expect(directive(policy, "object-src")).toEqual(["'none'"]);
      expect(directive(policy, "base-uri")).toEqual(["'self'"]);
      expect(directive(policy, "form-action")).toEqual(["'self'"]);

      const scripts = directive(policy, "script-src");
      expect(scripts).toContain("https://challenges.cloudflare.com");
      expect(scripts).toContain("https://www.googletagmanager.com");
      expect(scripts).toContain("https://www.clarity.ms");
      expect(scripts).not.toContain("'unsafe-eval'");
      expect(scripts.some((source) => source.startsWith("'nonce-"))).toBe(false);
      expect(directive(policy, "img-src")).toContain("https://res.cloudinary.com");
    }
  });

  test("API and static asset responses carry the baseline headers too", async ({
    request,
  }) => {
    const search = await request.get("/api/search?q=sema");
    expectBaselineSecurityHeaders(search);

    const robots = await request.get("/robots.txt");
    expectBaselineSecurityHeaders(robots);
  });

  test("/admin/login gets a fresh per-request nonce CSP and stamps its scripts", async ({
    request,
    page,
  }) => {
    const first = await request.get("/admin/login");
    expect(first.status()).toBe(200);
    expectBaselineSecurityHeaders(first);
    const firstPolicies = headerValues(first, "content-security-policy");
    expect(firstPolicies).toHaveLength(1);

    const scripts = directive(firstPolicies[0], "script-src");
    const nonceSource = scripts.find((source) => source.startsWith("'nonce-"));
    expect(nonceSource).toBeDefined();
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(directive(firstPolicies[0], "frame-ancestors")).toEqual(["'none'"]);

    const second = await request.get("/admin/login");
    const secondScripts = directive(
      headerValues(second, "content-security-policy")[0],
      "script-src",
    );
    expect(secondScripts.find((source) => source.startsWith("'nonce-"))).not.toBe(
      nonceSource,
    );

    // Every inline script in the HTML carries the nonce from that response's CSP.
    const nonce = (nonceSource as string).slice("'nonce-".length, -1);
    const html = await first.text();
    const inlineScripts = [...html.matchAll(/<script\b([^>]*)>/g)]
      .map((match) => match[1])
      .filter((attrs) => !/\bsrc=/.test(attrs));
    expect(inlineScripts.length).toBeGreaterThan(0);
    for (const attrs of inlineScripts) {
      expect(attrs).toContain(`nonce="${nonce}"`);
    }

    await expectNoCspViolations(page, "/admin/login");
    await expect(page.getByLabel(/Email/i)).toBeVisible();
  });
});

test.describe("No CSP violations in a real browser (S9)", () => {
  test("home", async ({ page }) => {
    await expectNoCspViolations(page, "/");
  });

  test("peptide profile", async ({ page }) => {
    const href = await firstDetailHref(page, "/peptides", "/peptides/");
    expect(href).not.toBeNull();
    await expectNoCspViolations(page, href as string);
  });

  test("calculator (with an interaction)", async ({ page }) => {
    await expectNoCspViolations(
      page,
      "/tools/reconstitution-calculator",
      async () => {
        const firstInput = page.locator("main input").first();
        await firstInput.click();
        await firstInput.fill("5");
        await page.keyboard.press("Tab");
      },
    );
  });

  test("contact form loads Turnstile from the allowlisted host", async ({
    page,
  }) => {
    let turnstileRequested = false;
    await page.route("https://challenges.cloudflare.com/**", async (route) => {
      turnstileRequested = true;
      await route.fulfill({
        contentType: "application/javascript",
        body: "window.turnstile={render:function(){return 'w1'},reset:function(){},remove:function(){}};",
      });
    });
    await expectNoCspViolations(page, "/contact", async () => {
      await page.getByLabel(/email/i).first().focus();
      await expect.poll(() => turnstileRequested).toBe(true);
    });
  });

  test("admin login", async ({ page }) => {
    await expectNoCspViolations(page, "/admin/login");
  });

  test("admin dashboard and a list page after sign-in", async ({ page }) => {
    test.setTimeout(90_000);
    const csp = await recordCspViolations(page);
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await signInAsAdmin(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");

    for (const section of ["/admin/peptides", "/admin/peptides/new"]) {
      await page.goto(section);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // Let hydration and any lazy chunks run before reading violations.
      await page.waitForTimeout(1_000);
    }

    expect(await csp.read()).toEqual([]);
    expect(csp.consoleMessages).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
