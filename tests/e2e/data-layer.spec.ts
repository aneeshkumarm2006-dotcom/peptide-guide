import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readPublishedDbSnapshot } from "./helpers/db-counts";

test("dev data-test page renders seeded MongoDB docs, Markdown custom blocks, auto-links, local image fallback, and passes axe", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(error.message);
  });

  const response = await page.goto("/dev/data-test");
  expect(response?.status()).toBe(200);

  await expect(page).toHaveTitle(/Data layer test page/);
  await expect(page.locator("h1")).toHaveCount(1);

  // Seeded documents rendered via lib/data
  const db = await readPublishedDbSnapshot();
  const weightLossCount =
    db.goalsBySlug["weight-loss"]?.publishedPeptides.length ?? 0;
  await expect(
    page.getByRole("heading", { name: "Semaglutide", level: 2, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: new RegExp(`Weight loss \\(${weightLossCount}\\)`, "i"),
      level: 2,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Reconstitution", level: 2, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "How peptide reconstitution maths works",
      level: 2,
      exact: true,
    }),
  ).toBeVisible();

  // D2: medical review pending notice (no invented reviewer)
  await expect(page.getByText("Medical review pending")).toHaveCount(0);

  // Markdown custom blocks rendered into V3 components (including live Stage 5 mini calculator)
  await expect(
    page.locator('[data-md-block="takeaways"]').first(),
  ).toBeVisible();
  await expect(page.locator('[data-md-block="callout"]').first()).toBeVisible();
  const miniCalc = page.locator('[data-calculator-embed="true"]').first();
  await expect(miniCalc).toBeVisible();
  await expect(miniCalc.locator("output")).toHaveText("10");

  // First-mention auto-links for glossary & peptide terms
  await expect(
    page.locator('a[data-autolink="glossary"][data-autolink-slug="reconstitution"]').first(),
  ).toBeVisible();
  await expect(
    page.locator('a[data-autolink="peptide"][data-autolink-slug="semaglutide"]').first(),
  ).toBeVisible();

  // Local image fallback rendered with required alt text and actually loaded
  const diagram = page.getByRole("img", {
    name: /Three-step concentration calculation diagram/i,
  });
  await diagram.scrollIntoViewIfNeeded();
  await expect(diagram).toBeVisible();
  await expect(diagram).toHaveAttribute("src", "/images/reconstitution-steps.svg");
  await expect
    .poll(() =>
      diagram.evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);

  // Zero console errors
  expect(consoleErrors).toEqual([]);

  // WCAG 2.1 AA accessibility check
  await page.waitForLoadState("networkidle");
  const axeResults = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const seriousOrCritical = axeResults.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(seriousOrCritical).toEqual([]);

  // Mobile 375px horizontal overflow check
  await page.setViewportSize({ width: 375, height: 812 });
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(hasOverflow).toBe(false);
});

test("/api/search returns semaglutide autocomplete results for q=sem", async ({
  request,
}) => {
  const response = await request.get("/api/search?q=sem");
  expect(response.status()).toBe(200);

  const body = (await response.json()) as {
    query: string;
    source: string;
    results: Array<{ slug: string; title: string; type: string; href: string }>;
  };

  expect(body.query).toBe("sem");
  expect(["atlas", "fuse"]).toContain(body.source);
  expect(body.results.some((item) => item.slug === "semaglutide")).toBe(true);
});

test("proxy.ts serves cached 301 redirect from the redirects collection", async ({
  request,
}) => {
  const response = await request.get("/old-semaglutide", {
    maxRedirects: 0,
  });

  expect(response.status()).toBe(301);
  expect(response.headers()["location"]).toMatch(/\/peptides\/semaglutide$/);
});
