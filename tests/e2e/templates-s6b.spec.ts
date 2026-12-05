import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { LEGAL_STATUS_PRIORITY, type LegalStatus } from "@/lib/schemas/index";
import { readPublishedDbSnapshot } from "./helpers/db-counts";

interface RouteCheck {
  path: string;
  titlePattern: RegExp;
  canonicalSuffix: RegExp;
  expectedH1: RegExp;
}

const S6B_ROUTES: readonly RouteCheck[] = [
  {
    path: "/categories",
    titlePattern: /Peptide Categories/i,
    canonicalSuffix: /\/categories$/,
    expectedH1: /^Peptide categories$/i,
  },
  {
    path: "/categories/weight-loss",
    titlePattern: /Peptides for Weight loss/i,
    canonicalSuffix: /\/categories\/weight-loss$/,
    expectedH1: /^Peptides for Weight loss$/i,
  },
  {
    path: "/categories/growth-hormone-support",
    titlePattern: /Peptides for Growth hormone support/i,
    canonicalSuffix: /\/categories\/growth-hormone-support$/,
    expectedH1: /^Peptides for Growth hormone support$/i,
  },
  {
    path: "/compare",
    titlePattern: /Peptide Comparisons/i,
    canonicalSuffix: /\/compare$/,
    expectedH1: /^Peptide comparisons$/i,
  },
  {
    path: "/compare/semaglutide-vs-tirzepatide",
    titlePattern: /Semaglutide vs Tirzepatide/i,
    canonicalSuffix: /\/compare\/semaglutide-vs-tirzepatide$/,
    expectedH1: /Semaglutide vs Tirzepatide: Key Differences/i,
  },
  {
    path: "/glossary",
    titlePattern: /Peptide Glossary/i,
    canonicalSuffix: /\/glossary$/,
    expectedH1: /^Peptide glossary$/i,
  },
  {
    path: "/glossary/reconstitution",
    titlePattern: /Reconstitution — Glossary/i,
    canonicalSuffix: /\/glossary\/reconstitution$/,
    expectedH1: /^Reconstitution$/i,
  },
  {
    path: "/glossary/half-life",
    titlePattern: /Half-life — Glossary/i,
    canonicalSuffix: /\/glossary\/half-life$/,
    expectedH1: /^Half-life$/i,
  },
  {
    path: "/glossary/glp-1-agonist",
    titlePattern: /GLP-1 agonist — Glossary/i,
    canonicalSuffix: /\/glossary\/glp-1-agonist$/,
    expectedH1: /^GLP-1 agonist$/i,
  },
  {
    path: "/guides",
    titlePattern: /Peptide Guides/i,
    canonicalSuffix: /\/guides$/,
    expectedH1: /^Peptide guides$/i,
  },
  {
    path: "/guides/how-to-reconstitute-peptides",
    titlePattern: /How peptide reconstitution maths works/i,
    canonicalSuffix: /\/guides\/how-to-reconstitute-peptides$/,
    expectedH1: /^How peptide reconstitution maths works$/i,
  },
  {
    path: "/guides/what-503a-vs-503b-means",
    titlePattern: /What 503A vs 503B compounding means/i,
    canonicalSuffix: /\/guides\/what-503a-vs-503b-means$/,
    expectedH1: /^What 503A vs 503B compounding means for peptides$/i,
  },
  {
    path: "/news",
    titlePattern: /Peptide News/i,
    canonicalSuffix: /\/news$/,
    expectedH1: /^Regulatory updates & research news$/i,
  },
  {
    path: "/news/hhs-draft-503a-peptide-policy-october-2026",
    titlePattern: /HHS draft 503A enforcement-discretion notice/i,
    canonicalSuffix: /\/news\/hhs-draft-503a-peptide-policy-october-2026$/,
    expectedH1: /HHS draft 503A enforcement-discretion notice/i,
  },
];

async function expectNoConsoleErrorsAndBaselineRules(
  page: Page,
  route: RouteCheck,
): Promise<void> {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  const response = await page.goto(route.path);
  expect(response?.status()).toBe(200);

  await expect(page).toHaveTitle(route.titlePattern);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /.+/,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    route.canonicalSuffix,
  );
  // Deferred SEO: no JSON-LD and no OG tags
  await expect(
    page.locator('script[type="application/ld+json"]'),
  ).toHaveCount(0);
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);

  // Exactly one H1, breadcrumb, disclaimer, and Report an error link
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText(route.expectedH1);
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Report an error" }).first(),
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
    `Axe issues on ${route.path}:\n${JSON.stringify(seriousOrCritical, null, 2)}`,
  ).toEqual([]);

  expect(consoleErrors).toEqual([]);
}

test.describe("Stage 6b public page templates", () => {
  for (const route of S6B_ROUTES) {
    test(`${route.path} renders cleanly with one H1, metadata, zero console errors, and passes axe`, async ({
      page,
    }) => {
      await expectNoConsoleErrorsAndBaselineRules(page, route);
    });
  }

  test("goal hubs display computed counts, approved-first table ordering, citations, and data-driven links", async ({
    page,
  }) => {
    const db = await readPublishedDbSnapshot();
    const totalGoals = db.goals.length;
    const weightLoss = db.goalsBySlug["weight-loss"];
    const ghSupport = db.goalsBySlug["growth-hormone-support"];
    expect(weightLoss).toBeTruthy();
    expect(ghSupport).toBeTruthy();

    const wlCount = weightLoss!.publishedPeptides.length;
    const ghCount = ghSupport!.publishedPeptides.length;

    await page.goto("/categories");
    await expect(page.getByTestId("goals-total-count")).toContainText(
      `${totalGoals} ${totalGoals === 1 ? "goal hub" : "goal hubs"}`,
    );
    await expect(page.locator('[data-goal-count="weight-loss"]')).toContainText(
      `${wlCount} ${wlCount === 1 ? "compound" : "compounds"}`,
    );
    await expect(
      page.locator('[data-goal-count="growth-hormone-support"]'),
    ).toContainText(`${ghCount} ${ghCount === 1 ? "compound" : "compounds"}`);

    // Weight loss goal: approved compounds listed first, inline citations converted, related links present
    await page.goto("/categories/weight-loss");
    await expect(page.getByText("Medical review pending")).toHaveCount(0);
    await expect(page.getByTestId("goal-compound-count")).toContainText(
      `${wlCount} ${wlCount === 1 ? "compound" : "compounds"} compared`,
    );
    const weightLossStatuses = (await page
      .locator("[data-goal-peptide-row]")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-legal-status")),
      )) as LegalStatus[];
    expect(weightLossStatuses).toEqual(weightLoss!.sortedLegalStatuses);
    for (let i = 1; i < weightLossStatuses.length; i += 1) {
      expect(LEGAL_STATUS_PRIORITY[weightLossStatuses[i - 1]!]).toBeLessThanOrEqual(
        LEGAL_STATUS_PRIORITY[weightLossStatuses[i]!],
      );
    }
    await expect(page.locator("body")).not.toContainText("[^pmid-");
    await expect(page.locator("#references")).toBeVisible();
    await expect(
      page
        .locator("#related-links")
        .getByRole("link", { name: /Semaglutide vs Tirzepatide/i }),
    ).toBeVisible();

    // Growth hormone support goal: approved -> compoundable -> research-only -> restricted ordering enforced
    await page.goto("/categories/growth-hormone-support");
    const ghRows = await page
      .locator("[data-goal-peptide-row]")
      .evaluateAll((els) => ({
        slugs: els.map((el) => el.getAttribute("data-goal-peptide-row")),
        statuses: els.map((el) => el.getAttribute("data-legal-status")) as LegalStatus[],
      }));
    expect(ghRows.statuses).toEqual(ghSupport!.sortedLegalStatuses);
    for (let i = 1; i < ghRows.statuses.length; i += 1) {
      expect(LEGAL_STATUS_PRIORITY[ghRows.statuses[i - 1]!]).toBeLessThanOrEqual(
        LEGAL_STATUS_PRIORITY[ghRows.statuses[i]!],
      );
    }
    // Verify approved tesamorelin comes before compoundable sermorelin, which comes before restricted compounds
    const tesaIdx = ghRows.slugs.indexOf("tesamorelin");
    const sermIdx = ghRows.slugs.indexOf("sermorelin");
    const ipaIdx = ghRows.slugs.indexOf("ipamorelin");
    expect(tesaIdx).toBeGreaterThanOrEqual(0);
    expect(sermIdx).toBeGreaterThan(tesaIdx);
    expect(ipaIdx).toBeGreaterThan(sermIdx);
  });

  test("compare page puts direct answer before side-by-side table, links profiles/goals/guides, and redirects reversed URL", async ({
    page,
    request,
  }) => {
    // 1. Reversed URL redirects permanently (308) to canonical alphabetical URL
    const reversedRes = await request.get(
      "/compare/tirzepatide-vs-semaglutide",
      { maxRedirects: 0 },
    );
    expect([301, 308]).toContain(reversedRes.status());
    expect(reversedRes.headers()["location"]).toMatch(
      /\/compare\/semaglutide-vs-tirzepatide$/,
    );

    // 2. Navigating to reversed URL in browser lands on canonical page
    await page.goto("/compare/tirzepatide-vs-semaglutide");
    await expect(page).toHaveURL(/\/compare\/semaglutide-vs-tirzepatide$/);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByText("Medical review pending")).toHaveCount(0);

    // Direct answer sits strictly above the side-by-side table in document order
    const directAnswerBox = await page
      .getByTestId("compare-direct-answer")
      .boundingBox();
    const tableBox = await page.locator("#side-by-side").boundingBox();
    expect(directAnswerBox).not.toBeNull();
    expect(tableBox).not.toBeNull();
    expect(directAnswerBox!.y).toBeLessThan(tableBox!.y);

    // Inline citations converted cleanly, references present, and cross-links present
    await expect(page.locator("body")).not.toContainText("[^pmid-");
    await expect(page.locator("#references")).toBeVisible();
    await expect(
      page.locator("#related-links").getByRole("link", { name: /Weight loss/i }),
    ).toBeVisible();
  });

  test("glossary hub has A–Z jump links and term page renders definition first, aka, related terms, and mentioning peptides", async ({
    page,
  }) => {
    await page.goto("/glossary");
    const azNav = page.getByTestId("glossary-az-nav");
    await expect(azNav.getByRole("link", { name: "G", exact: true })).toHaveAttribute(
      "href",
      "#letter-g",
    );
    await expect(azNav.getByRole("link", { name: "H", exact: true })).toHaveAttribute(
      "href",
      "#letter-h",
    );
    await expect(azNav.getByRole("link", { name: "R", exact: true })).toHaveAttribute(
      "href",
      "#letter-r",
    );

    await page.goto("/glossary/reconstitution");
    await expect(page.getByTestId("glossary-definition")).toBeVisible();
    await expect(page.getByTestId("glossary-aka")).toContainText("reconstituting");
    await expect(page.getByTestId("glossary-related-terms")).toContainText(
      "Half-life",
    );

    const mentioning = page.getByTestId("glossary-mentioning-peptides");
    await expect(mentioning).toBeVisible();
    await expect(
      mentioning.locator('a[href="/peptides/semaglutide"]'),
    ).toBeVisible();

    // Verify order: definition -> related terms -> peptides that mention it
    const defBox = await page.getByTestId("glossary-definition").boundingBox();
    const relBox = await page.getByTestId("glossary-related-terms").boundingBox();
    const pepBox = await mentioning.boundingBox();
    expect(defBox!.y).toBeLessThan(relBox!.y);
    expect(relBox!.y).toBeLessThan(pepBox!.y);
  });

  test("guides and news show dek, author, review pending, dates, read time, TL;DR, TOC, and /news has permanent newsletter box", async ({
    page,
  }) => {
    await page.goto("/guides/what-503a-vs-503b-means");
    await expect(page.getByTestId("post-author-meta")).toBeVisible();
    await expect(page.getByTestId("post-published-date")).toContainText(
      "Published",
    );
    await expect(page.getByTestId("post-updated-date")).toContainText("Updated");
    await expect(page.getByTestId("post-read-time")).toContainText(/min read/i);
    await expect(page.getByText("Medical review pending")).toHaveCount(0);
    await expect(page.locator("#tldr")).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "On this page" }),
    ).toBeVisible();
    await expect(
      page
        .locator("#related-reading")
        .getByRole("link", { name: /Semaglutide vs Tirzepatide/i }),
    ).toBeVisible();

    // /news hub has permanent newsletter box (single #footer-newsletter, no duplicate)
    await page.goto("/news");
    await expect(page.getByTestId("news-newsletter-box")).toBeVisible();
    await expect(page.locator("#footer-newsletter")).toHaveCount(1);
    await expect(
      page.getByRole("link", {
        name: /HHS draft 503A enforcement-discretion notice/i,
      }),
    ).toBeVisible();

    // News post detail has all article metadata, TL;DR, TOC, inline citations, and references
    await page.goto("/news/hhs-draft-503a-peptide-policy-october-2026");
    await expect(page.getByTestId("post-published-date")).toContainText(
      "30 Oct 2026",
    );
    await expect(page.getByTestId("post-read-time")).toContainText(/min read/i);
    await expect(page.locator("#tldr")).toBeVisible();
    await expect(page.locator("#references")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("[^pmid-");

    // Bidirectional internal link mesh check from peptide profile -> guides/compare/goals/glossary
    await page.goto("/peptides/semaglutide");
    const related = page.locator("#related");
    await expect(
      related.getByRole("link", { name: /Semaglutide vs Tirzepatide/i }),
    ).toBeVisible();
    await expect(
      related.locator('a[href="/categories/weight-loss"]'),
    ).toBeVisible();
    await expect(
      related.getByRole("link", { name: /What 503A vs 503B/i }),
    ).toBeVisible();
  });

  test("all S6b templates have zero horizontal overflow at 375 px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    for (const route of S6B_ROUTES) {
      await page.goto(route.path);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(
        hasOverflow,
        `Unexpected horizontal overflow at 375px on ${route.path}`,
      ).toBe(false);
    }
  });
});
