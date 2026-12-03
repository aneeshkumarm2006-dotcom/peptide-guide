import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { LEGAL_STATUSES } from "@/lib/schemas/index";
import { readPublishedDbSnapshot } from "./helpers/db-counts";

test.describe("Home page (D10)", () => {
  test("renders D10 sections with computed numbers, honest D2 standards, canonical URL, single H1, zero console errors, and passes axe", async ({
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

    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle(/My Peptide Guide/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /.+/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /^https?:\/\//,
    );
    // Deferred SEO: no JSON-LD and no OG image tags
    await expect(
      page.locator('script[type="application/ld+json"]'),
    ).toHaveCount(0);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);

    // Exactly one H1
    const headings = page.locator("h1");
    await expect(headings).toHaveCount(1);
    await expect(headings).toHaveText("Peptides, explained.");

    // Computed counts on legal-status-at-a-glance section (from DB)
    const db = await readPublishedDbSnapshot();
    for (const status of LEGAL_STATUSES) {
      await expect(
        page.locator(`[data-home-status-count="${status}"]`),
      ).toContainText(String(db.regulatoryCounts[status]));
    }
    await expect(page.getByTestId("home-legal-updated")).toContainText(
      /Updated \d+ [A-Z][a-z]{2} \d{4}/,
    );

    // Goal tiles show computed counts from DB
    for (const goal of db.goals) {
      const n = goal.publishedPeptides.length;
      const tile = page.locator(`a[href="/categories/${goal.slug}"]`).first();
      await expect(tile).toContainText(
        `${n} ${n === 1 ? "peptide" : "peptides"}`,
      );
    }

    // D2: honest standards section (no invented reviewer)
    await expect(
      page.getByText("No medical reviewer yet"),
    ).toBeVisible();

    // Footer disclaimer & Report an error present, and no duplicate newsletter box
    await expect(
      page.getByRole("link", { name: "Report an error" }).first(),
    ).toBeVisible();
    await expect(page.locator("#footer-newsletter")).toHaveCount(1);

    // WCAG 2.1 AA check
    await page.waitForLoadState("networkidle");
    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const seriousOrCritical = axeResults.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      seriousOrCritical,
      `Axe issues on /:\n${JSON.stringify(seriousOrCritical, null, 2)}`,
    ).toEqual([]);

    expect(consoleErrors).toEqual([]);
  });

  test("hero search autocomplete works by keyboard (combobox ARIA pattern)", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(error.message));

    await page.goto("/");

    const combobox = page.getByRole("combobox", {
      name: /Search peptides, glossary terms, or guides/i,
    });
    await expect(combobox).toBeVisible();
    await expect(combobox).toHaveAttribute("aria-expanded", "false");

    await combobox.click();
    await combobox.fill("sema");

    const listbox = page.getByRole("listbox", { name: "Search suggestions" });
    await expect(listbox).toBeVisible();
    await expect(combobox).toHaveAttribute("aria-expanded", "true");

    const semaglutideOption = listbox
      .getByRole("option")
      .filter({ hasText: "Semaglutide" })
      .first();
    await expect(semaglutideOption).toBeVisible();

    // Escape closes the listbox
    await page.keyboard.press("Escape");
    await expect(listbox).toBeHidden();
    await expect(combobox).toHaveAttribute("aria-expanded", "false");

    // ArrowDown re-opens and highlights the first result, Enter navigates
    await page.keyboard.press("ArrowDown");
    await expect(listbox).toBeVisible();
    const firstOption = listbox.getByRole("option").first();
    await expect(firstOption).toHaveAttribute("aria-selected", "true");
    await expect(firstOption).toContainText("Semaglutide");
    const activeId = await combobox.getAttribute("aria-activedescendant");
    expect(activeId).toBeTruthy();

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/peptides\/semaglutide$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Semaglutide",
    );

    expect(consoleErrors).toEqual([]);
  });

  test("home page has zero horizontal overflow at 375 px", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasOverflow).toBe(false);
  });
});
