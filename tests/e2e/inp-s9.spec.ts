import { expect, test, type Page } from "@playwright/test";
import { firstDetailHref } from "./helpers/links";

/**
 * Lighthouse's navigation mode cannot measure INP, so this is the lab stand-in:
 * the slowest interaction on each budget template, from the browser's Event
 * Timing API (techstack §11 budget: INP < 200 ms).
 *
 * - Unthrottled (this machine's CPU) is a hard assertion.
 * - 4x CPU throttle (Lighthouse's mobile profile, roughly a mid-range phone) is
 *   recorded as a test annotation, not asserted: the home page currently exceeds
 *   200 ms there. See `_ai_context/reports/S9.md`.
 */
// One worker per file: these specs are CPU-heavy (axe loops, CPU throttling) and
// would otherwise starve the older specs that run beside them.
test.describe.configure({ mode: "serial" });

const INP_BUDGET_MS = 200;
const PROFILES = [
  { name: "unthrottled", rate: 1, assert: true },
  { name: "4x CPU throttle", rate: 4, assert: false },
] as const;

async function observeInteractions(page: Page, rate: number): Promise<void> {
  await page.addInitScript(() => {
    const durations: number[] = [];
    (window as unknown as { __interactionMs: number[] }).__interactionMs = durations;
    // `interactionId` and `durationThreshold` are Event Timing additions that the
    // bundled DOM typings do not declare yet.
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<
        PerformanceEntry & { interactionId?: number }
      >) {
        if (entry.interactionId) durations.push(entry.duration);
      }
    });
    observer.observe({
      type: "event",
      buffered: true,
      durationThreshold: 16,
    } as PerformanceObserverInit);
  });
  if (rate > 1) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  }
}

async function slowestInteraction(page: Page): Promise<number> {
  await page.waitForTimeout(400); // Event Timing entries land after the next frame.
  const durations = await page.evaluate(
    () => (window as unknown as { __interactionMs: number[] }).__interactionMs,
  );
  return durations.length ? Math.max(...durations) : 0;
}

function report(name: string, ms: number, asserted: boolean): void {
  test.info().annotations.push({
    type: "slowest-interaction",
    description: `${name}: ${Math.round(ms)} ms${asserted ? "" : " (not asserted)"}`,
  });
  if (asserted) {
    expect(ms, `${name}: slowest interaction`).toBeLessThan(INP_BUDGET_MS);
  }
}

for (const profile of PROFILES) {
  test.describe(`INP proxy, ${profile.name} (S9)`, () => {
    test.setTimeout(120_000);

    test("home: search dialog, typing and keyboard navigation", async ({ page }) => {
      await observeInteractions(page, profile.rate);
      await page.goto("/");
      await page.waitForLoadState("networkidle");

      await page.getByTestId("header-search-trigger").click();
      await expect(page.getByRole("dialog").first()).toBeVisible();
      await page.keyboard.type("sema", { delay: 60 });
      await page.waitForTimeout(400);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");

      report(`home (${profile.name})`, await slowestInteraction(page), profile.assert);
    });

    test("peptide profile: opening a disclosure, scrolling, search", async ({ page }) => {
      const href = await firstDetailHref(page, "/peptides", "/peptides/");
      expect(href).not.toBeNull();
      await observeInteractions(page, profile.rate);
      await page.goto(href as string);
      await page.waitForLoadState("networkidle");

      const summary = page.locator("main summary:visible").first();
      if (await summary.count()) {
        await summary.click();
      }
      await page.mouse.wheel(0, 1200);
      await page.getByTestId("header-search-trigger").click();
      await expect(page.getByRole("dialog").first()).toBeVisible();
      await page.keyboard.press("Escape");

      report(`profile (${profile.name})`, await slowestInteraction(page), profile.assert);
    });

    test("calculator: typing into the inputs", async ({ page }) => {
      await observeInteractions(page, profile.rate);
      await page.goto("/tools/reconstitution-calculator");
      await page.waitForLoadState("networkidle");

      const inputs = page.locator("main input[inputmode='decimal']");
      await expect(inputs.first()).toBeVisible({ timeout: 30_000 });
      const count = await inputs.count();
      for (let i = 0; i < Math.min(count, 3); i += 1) {
        await inputs.nth(i).click();
        await page.keyboard.press("Control+A");
        await page.keyboard.type("12.5", { delay: 50 });
      }

      report(`calculator (${profile.name})`, await slowestInteraction(page), profile.assert);
    });
  });
}
