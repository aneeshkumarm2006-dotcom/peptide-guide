import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { recordCspViolations } from "./helpers/csp";

/**
 * The real site builds with blank GA4/Clarity IDs, so the live banner stays off.
 * `/dev/consent` mounts the same <ConsentManager> with dummy IDs; the analytics
 * hosts are intercepted so nothing leaves the machine. A request that reaches the
 * route handler has already passed the page's CSP.
 */
const CONSENT_PATH = "/dev/consent";
const GA_ID = "G-TEST123456";

const ANALYTICS_HOST = /(^|\.)(googletagmanager\.com|google-analytics\.com|clarity\.ms)$/;

interface AnalyticsTraffic {
  requests: string[];
}

async function stubAnalytics(page: Page): Promise<AnalyticsTraffic> {
  const traffic: AnalyticsTraffic = { requests: [] };
  page.on("request", (request) => {
    const { hostname } = new URL(request.url());
    if (ANALYTICS_HOST.test(hostname)) {
      traffic.requests.push(request.url());
    }
  });
  await page.route(
    (url) => ANALYTICS_HOST.test(url.hostname),
    async (route) => {
      const { hostname, pathname } = new URL(route.request().url());
      if (hostname === "www.googletagmanager.com" && pathname === "/gtag/js") {
        await route.fulfill({
          contentType: "application/javascript",
          body: "window.__gtagJsLoaded=true;",
        });
      } else if (hostname === "www.clarity.ms" && pathname.startsWith("/tag/")) {
        await route.fulfill({
          contentType: "application/javascript",
          body: "window.__clarityTagLoaded=true;",
        });
      } else {
        await route.fulfill({ status: 204, body: "" });
      }
    },
  );
  return traffic;
}

async function dataLayer(page: Page): Promise<unknown[][]> {
  return page.evaluate(() =>
    (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>)),
  );
}

function indexOfCommand(layer: unknown[][], command: string, arg?: string): number {
  return layer.findIndex(
    (entry) => entry[0] === command && (arg === undefined || entry[1] === arg),
  );
}

async function consentCookie(context: BrowserContext): Promise<string | undefined> {
  const cookies = await context.cookies();
  return cookies.find((cookie) => cookie.name === "mpg_consent")?.value;
}

test.describe("Consent banner and consent-gated analytics (S9)", () => {
  test("first visit: banner shows, consent defaults to denied, nothing analytics-related loads", async ({
    page,
  }) => {
    const traffic = await stubAnalytics(page);
    await page.goto(CONSENT_PATH);

    const banner = page.getByTestId("consent-banner");
    await expect(banner).toBeVisible();
    await expect(banner.getByRole("heading", { name: "Analytics cookies" })).toBeVisible();
    await expect(banner.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
      "href",
      "/privacy",
    );

    await expect
      .poll(async () => indexOfCommand(await dataLayer(page), "consent", "default"))
      .toBeGreaterThanOrEqual(0);
    const layer = await dataLayer(page);
    const defaultEntry = layer[indexOfCommand(layer, "consent", "default")];
    expect(defaultEntry[2]).toEqual({
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
    });
    expect(indexOfCommand(layer, "config")).toBe(-1);

    await page.waitForLoadState("networkidle");
    expect(traffic.requests).toEqual([]);
    await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0);
    await expect(page.locator('script[src*="clarity.ms"]')).toHaveCount(0);
  });

  test("the banner is non-blocking: the page behind it stays usable", async ({
    page,
  }) => {
    await page.goto(CONSENT_PATH);
    await expect(page.getByTestId("consent-banner")).toBeVisible();

    const search = page.getByRole("button", { name: /search/i }).first();
    await search.click();
    await expect(page.getByRole("dialog").first()).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("accept: stores the choice, updates Consent Mode before GA4 configures, loads GA4 and Clarity", async ({
    page,
    context,
  }) => {
    const traffic = await stubAnalytics(page);
    const csp = await recordCspViolations(page);
    await page.goto(CONSENT_PATH);

    await page.getByTestId("consent-accept").click();
    await expect(page.getByTestId("consent-banner")).toHaveCount(0);
    expect(await consentCookie(context)).toBe("granted");

    await expect
      .poll(() => traffic.requests.some((url) => url.includes(`gtag/js?id=${GA_ID}`)))
      .toBe(true);
    await expect
      .poll(() => traffic.requests.some((url) => url.includes("clarity.ms/tag/testclar1")))
      .toBe(true);
    await expect
      .poll(() => page.evaluate(() => Boolean((window as never as Record<string, unknown>).__clarityTagLoaded)))
      .toBe(true);

    await expect
      .poll(async () => indexOfCommand(await dataLayer(page), "config", GA_ID))
      .toBeGreaterThanOrEqual(0);
    const layer = await dataLayer(page);
    const defaultIndex = indexOfCommand(layer, "consent", "default");
    const updateIndex = indexOfCommand(layer, "consent", "update");
    const configIndex = indexOfCommand(layer, "config", GA_ID);
    expect(defaultIndex).toBeGreaterThanOrEqual(0);
    expect(updateIndex).toBeGreaterThan(defaultIndex);
    expect(configIndex).toBeGreaterThan(updateIndex);
    expect(layer[updateIndex][2]).toEqual({
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
    });

    expect(await csp.read()).toEqual([]);
  });

  test("a returning visitor who accepted gets analytics without seeing the banner again", async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: "mpg_consent", value: "granted", url: "http://127.0.0.1:3100" },
    ]);
    const traffic = await stubAnalytics(page);
    await page.goto(CONSENT_PATH);

    await expect(page.getByTestId("consent-banner")).toHaveCount(0);
    await expect
      .poll(() => traffic.requests.some((url) => url.includes(`gtag/js?id=${GA_ID}`)))
      .toBe(true);

    await expect
      .poll(async () => indexOfCommand(await dataLayer(page), "config", GA_ID))
      .toBeGreaterThanOrEqual(0);
    const layer = await dataLayer(page);
    expect(indexOfCommand(layer, "consent", "default")).toBeLessThan(
      indexOfCommand(layer, "consent", "update"),
    );
    expect(indexOfCommand(layer, "consent", "update")).toBeLessThan(
      indexOfCommand(layer, "config", GA_ID),
    );
  });

  test("decline: stores the choice, keeps Consent Mode denied, loads nothing, and stays quiet on reload", async ({
    page,
    context,
  }) => {
    const traffic = await stubAnalytics(page);
    await page.goto(CONSENT_PATH);

    await page.getByTestId("consent-decline").click();
    await expect(page.getByTestId("consent-banner")).toHaveCount(0);
    expect(await consentCookie(context)).toBe("denied");

    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("consent-banner")).toHaveCount(0);
    expect(traffic.requests).toEqual([]);

    const layer = await dataLayer(page);
    const update = layer[indexOfCommand(layer, "consent", "update")];
    expect(update[2]).toMatchObject({ analytics_storage: "denied" });
    expect(indexOfCommand(layer, "config")).toBe(-1);
  });

  test("Cookie settings reopens the banner with focus inside, Escape closes it and returns focus", async ({
    page,
  }) => {
    await stubAnalytics(page);
    await page.goto(CONSENT_PATH);
    await page.getByTestId("consent-decline").click();
    await expect(page.getByTestId("consent-banner")).toHaveCount(0);

    const trigger = page.getByRole("button", { name: "Cookie settings" });
    await trigger.focus();
    await page.keyboard.press("Enter");

    const banner = page.getByTestId("consent-banner");
    await expect(banner).toBeVisible();
    await expect(page.getByTestId("consent-current")).toHaveText("Right now: analytics off.");
    await expect(page.getByTestId("consent-accept")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(banner).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("withdrawing consent after accepting disables GA4 and clears analytics cookies", async ({
    page,
    context,
  }) => {
    await stubAnalytics(page);
    await page.goto(CONSENT_PATH);
    await page.getByTestId("consent-accept").click();
    await expect.poll(() => page.evaluate(() => Boolean((window as never as Record<string, unknown>).__gtagJsLoaded))).toBe(true);

    // Pretend the analytics scripts planted their first-party cookies.
    await page.evaluate(() => {
      document.cookie = "_ga=GA1.1.1.1; Path=/";
      document.cookie = "_ga_TEST123456=GS1.1.1; Path=/";
      document.cookie = "_clck=abc; Path=/";
    });

    await page.getByRole("button", { name: "Cookie settings" }).click();
    await expect(page.getByTestId("consent-current")).toHaveText("Right now: analytics on.");
    await page.getByTestId("consent-decline").click();

    expect(await consentCookie(context)).toBe("denied");
    const remaining = (await context.cookies()).map((cookie) => cookie.name);
    expect(remaining).not.toContain("_ga");
    expect(remaining).not.toContain("_ga_TEST123456");
    expect(remaining).not.toContain("_clck");

    expect(
      await page.evaluate(
        (id) => (window as never as Record<string, unknown>)[`ga-disable-${id}`],
        GA_ID,
      ),
    ).toBe(true);
    const layer = await dataLayer(page);
    const lastUpdate = [...layer].reverse().find((e) => e[0] === "consent" && e[1] === "update");
    expect(lastUpdate?.[2]).toMatchObject({ analytics_storage: "denied" });
  });

  test("keyboard: both choices are reachable with Tab and show a visible focus ring", async ({
    page,
  }) => {
    await page.goto(CONSENT_PATH);
    const accept = page.getByTestId("consent-accept");
    const decline = page.getByTestId("consent-decline");
    await expect(accept).toBeVisible();

    await accept.focus();
    await expect(accept).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(decline).toBeFocused();

    const outlineWidth = await decline.evaluate(
      (el) => parseFloat(getComputedStyle(el).outlineWidth),
    );
    expect(outlineWidth).toBeGreaterThanOrEqual(2);
  });

  test("passes axe (WCAG 2.1 AA) with the banner open, desktop and mobile", async ({
    page,
  }) => {
    for (const viewport of [
      { width: 1280, height: 860 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(CONSENT_PATH);
      await expect(page.getByTestId("consent-banner")).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(
        results.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
        `axe at ${viewport.width}px`,
      ).toEqual([]);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow).toBe(false);
    }
  });

  test("mobile banner stays compact (under 40% of the viewport height)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(CONSENT_PATH);
    const box = await page.getByTestId("consent-banner").boundingBox();
    expect(box).not.toBeNull();
    expect((box?.height ?? 0) / 667).toBeLessThan(0.4);
  });
});

test.describe("Live site with no analytics IDs configured (S9)", () => {
  test("no banner, no Cookie settings link, no analytics requests", async ({
    page,
  }) => {
    test.skip(
      Boolean(process.env.NEXT_PUBLIC_GA_ID || process.env.NEXT_PUBLIC_CLARITY_ID),
      "Analytics IDs are set in this environment.",
    );
    const traffic = await stubAnalytics(page);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("consent-banner")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Cookie settings" })).toHaveCount(0);
    expect(traffic.requests).toEqual([]);
    expect(await dataLayer(page)).toEqual([]);
  });
});
