import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readPublishedDbSnapshot } from "./helpers/db-counts";

test.describe("Peptide index (/peptides)", () => {
  test("renders A–Z index with metadata, single H1, badges, Not a peptide flag, zero console errors, and passes axe", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    const response = await page.goto("/peptides");
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle(/Peptide Index/i);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /.+/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/peptides$/,
    );
    await expect(
      page.locator('script[type="application/ld+json"]'),
    ).toHaveCount(0);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText("Peptide index");
    await expect(
      page.getByRole("navigation", { name: "Breadcrumb" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Report an error" }).first(),
    ).toBeVisible();

    // All published compounds rendered with MK-677 marked "Not a peptide"
    const db = await readPublishedDbSnapshot();
    const total = db.peptides.length;
    const totalLabel = total === 1 ? "compound" : "compounds";
    await expect(page.getByTestId("peptide-index-count")).toContainText(
      `Showing ${total} of ${total} ${totalLabel}`,
    );
    const mkCard = page.getByRole("link", { name: /MK-677/i }).first();
    await expect(mkCard).toBeVisible();
    await expect(mkCard).toContainText("Not a peptide");
    await expect(mkCard).toContainText("Restricted");
    await expect(mkCard).toContainText("Grade B");

    await page.waitForLoadState("networkidle");
    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const seriousOrCritical = axeResults.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      seriousOrCritical,
      `Axe issues on /peptides:\n${JSON.stringify(seriousOrCritical, null, 2)}`,
    ).toEqual([]);

    expect(consoleErrors).toEqual([]);
  });

  test("filters by category, legal status, evidence grade, and alias text, and resets cleanly", async ({
    page,
  }) => {
    const db = await readPublishedDbSnapshot();
    const total = db.peptides.length;
    const totalLabel = total === 1 ? "compound" : "compounds";
    const ghCount = db.peptides.filter(
      (p) => p.category === "Growth hormone",
    ).length;
    const ghRestrictedCount = db.peptides.filter(
      (p) => p.category === "Growth hormone" && p.legalStatus === "restricted",
    ).length;
    const ghRestrictedGradeBCount = db.peptides.filter(
      (p) =>
        p.category === "Growth hormone" &&
        p.legalStatus === "restricted" &&
        p.evidenceGrade === "B",
    ).length;
    const ibutamorenCount = db.peptides.filter(
      (p) =>
        /ibutamoren/i.test(p.name) ||
        p.aliases.some((alias) => /ibutamoren/i.test(alias)),
    ).length;

    await page.goto("/peptides");

    const groups = page.getByTestId("peptide-index-groups");
    const count = page.getByTestId("peptide-index-count");

    // Filter by category: Growth hormone
    await page.getByLabel("Category").selectOption("Growth hormone");
    await expect(count).toContainText(
      `Showing ${ghCount} of ${total} ${totalLabel}`,
    );
    await expect(
      groups.locator('a[href="/peptides/mk-677"]'),
    ).toBeVisible();
    await expect(
      groups.locator('a[href="/peptides/semaglutide"]'),
    ).toBeHidden();

    // Combine with legal status: Restricted
    await page
      .getByRole("group", { name: "Filter by legal status" })
      .getByRole("button", { name: "Restricted" })
      .click();
    await expect(count).toContainText(
      `Showing ${ghRestrictedCount} of ${total} ${totalLabel}`,
    );
    await expect(
      groups.locator('a[href="/peptides/sermorelin"]'),
    ).toBeHidden();

    // Combine with evidence grade: Grade B
    await page
      .getByRole("group", { name: "Filter by evidence grade" })
      .getByRole("button", { name: "Grade B" })
      .click();
    await expect(count).toContainText(
      `Showing ${ghRestrictedGradeBCount} of ${total} ${totalLabel}`,
    );
    await expect(
      groups.locator('a[href="/peptides/mk-677"]'),
    ).toBeVisible();
    await expect(
      groups.locator('a[href="/peptides/ipamorelin"]'),
    ).toBeHidden();

    // Reset filters -> all published compounds back
    await page.getByRole("button", { name: "Reset filters" }).click();
    await expect(count).toContainText(
      `Showing ${total} of ${total} ${totalLabel}`,
    );
    await expect(
      groups.locator('a[href="/peptides/semaglutide"]'),
    ).toBeVisible();

    // Alias text search -> "ibutamoren" finds MK-677
    await page.getByLabel("Quick filter").fill("ibutamoren");
    await expect(count).toContainText(
      `Showing ${ibutamorenCount} of ${total} ${totalLabel}`,
    );
    await expect(
      groups.locator('a[href="/peptides/mk-677"]'),
    ).toBeVisible();
  });

  test("/peptides has zero horizontal overflow at 375 px", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/peptides");
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasOverflow).toBe(false);
  });
});

test.describe("Peptide profile (/peptides/{slug})", () => {
  test("approved profile (/peptides/semaglutide) renders all PRD §7 sections, separated label/study doses, mini calculator, checked legal status, cost ranges, inline citations, and passes axe", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    const response = await page.goto("/peptides/semaglutide");
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle(/Semaglutide/i);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/peptides\/semaglutide$/,
    );
    await expect(
      page.locator('script[type="application/ld+json"]'),
    ).toHaveCount(0);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("Semaglutide");
    await expect(
      page.getByRole("navigation", { name: "Breadcrumb" }),
    ).toBeVisible();

    // D2: Medical review pending shown (no fake reviewer)
    await expect(page.getByText("Medical review pending")).toBeVisible();

    // PRD §9: Both label doses (approved drug) and reported study doses rendered separately
    await expect(page.getByTestId("label-doses-section")).toBeVisible();
    await expect(page.getByTestId("study-doses-section")).toBeVisible();

    // Exactly one embedded mini reconstitution calculator (no duplicate from Markdown body)
    await expect(
      page.locator('[data-calculator-embed="true"]'),
    ).toHaveCount(1);
    await expect(
      page.locator('[data-calculator-embed="true"] output'),
    ).toHaveText("10");

    // Inline citation converted cleanly (no raw [^pmid-...] text). The long
    // write-up starts folded, so open it first.
    await page.getByRole("button", { name: "Read the full write-up" }).click();
    await expect(page.locator('a[data-citation-link="pmid-33567185"]')).toBeVisible();
    await expect(page.locator("body")).not.toContainText("[^pmid-");

    // Legal status checked date + link to change log on tracker
    await expect(page.getByTestId("legal-status-checked")).toContainText(
      /Checked \d+ [A-Z][a-z]{2} \d{4}/,
    );
    await expect(
      page.locator('a[href="/tools/legal-status#changelog-heading"]').first(),
    ).toBeVisible();

    // Cost context + References + FAQ present
    await expect(page.locator("#cost")).toBeVisible();
    await expect(page.locator("#faq")).toBeVisible();
    await expect(page.locator("#references")).toBeVisible();

    // Sticky TOC visible on desktop
    await expect(
      page.getByRole("navigation", { name: "On this page" }),
    ).toBeVisible();

    await page.waitForLoadState("networkidle");
    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const seriousOrCritical = axeResults.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      seriousOrCritical,
      `Axe issues on /peptides/semaglutide:\n${JSON.stringify(seriousOrCritical, null, 2)}`,
    ).toEqual([]);

    expect(consoleErrors).toEqual([]);
  });

  test("research compound (/peptides/bpc-157) hides label doses and empty cost section while showing study doses, mini calculator, and related compound", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    const response = await page.goto("/peptides/bpc-157");
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("BPC-157");

    // PRD §9: research compound has study doses, NEVER label doses
    await expect(page.getByTestId("label-doses-section")).toHaveCount(0);
    await expect(page.getByTestId("study-doses-section")).toBeVisible();

    // Empty cost section hidden from DOM and TOC
    await expect(page.locator("#cost")).toHaveCount(0);
    await expect(
      page.locator('aside nav[aria-label="On this page"] a[href="#cost"]'),
    ).toHaveCount(0);

    // Reconstitution calculator + related TB-500 visible
    await expect(page.locator('[data-calculator-embed="true"]')).toHaveCount(1);
    // The comparison and blend links also mention TB-500; target the profile.
    await expect(
      page.locator('#related a[href="/peptides/tb-500"]'),
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test("not-a-peptide profile (/peptides/mk-677) flags Not a peptide, hides empty reconstitution & cost sections, and has zero overflow at 375 px", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    const response = await page.goto("/peptides/mk-677");
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("MK-677");

    await expect(page.getByTestId("not-a-peptide-badge")).toBeVisible();
    await expect(page.getByTestId("label-doses-section")).toHaveCount(0);
    await expect(page.getByTestId("study-doses-section")).toBeVisible();

    // Empty reconstitution and cost sections hidden from DOM and TOC
    await expect(page.locator("#reconstitution")).toHaveCount(0);
    await expect(page.locator("#cost")).toHaveCount(0);
    await expect(
      page.locator(
        'aside nav[aria-label="On this page"] a[href="#reconstitution"]',
      ),
    ).toHaveCount(0);

    // Mobile 375px check: collapsible TOC visible & zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileTocSummary = page.locator("aside details summary", {
      hasText: "On this page",
    });
    await expect(mobileTocSummary).toBeVisible();
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasOverflow).toBe(false);

    expect(consoleErrors).toEqual([]);
  });
});
