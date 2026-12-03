import { expect, test } from "@playwright/test";

interface P0TemplateRoute {
  template: string;
  path: string;
  expectedH1: RegExp;
}

/**
 * One smoke test per public page template covering every P0 URL in PRD §6
 * that exists so far (plus the built P1 news template and newsletter UI pages).
 * Checks: HTTP 200, plain <title> & meta description, exactly one H1, and zero
 * console or uncaught page errors.
 */
const P0_TEMPLATE_ROUTES: readonly P0TemplateRoute[] = [
  { template: "Home", path: "/", expectedH1: /^Peptides, explained\.$/ },
  { template: "Peptide index", path: "/peptides", expectedH1: /^Peptide index$/i },
  {
    template: "Peptide profile",
    path: "/peptides/semaglutide",
    expectedH1: /Semaglutide/i,
  },
  { template: "Category index", path: "/categories", expectedH1: /^Peptide categories$/i },
  {
    template: "Goal hub",
    path: "/categories/weight-loss",
    expectedH1: /^Peptides for Weight loss$/i,
  },
  {
    template: "Compare hub",
    path: "/compare",
    expectedH1: /^Peptide comparisons$/i,
  },
  {
    template: "Comparison detail",
    path: "/compare/semaglutide-vs-tirzepatide",
    expectedH1: /Semaglutide vs Tirzepatide/i,
  },
  { template: "Tools hub", path: "/tools", expectedH1: /Tools/i },
  {
    template: "Reconstitution calculator",
    path: "/tools/reconstitution-calculator",
    expectedH1: /Reconstitution calculator/i,
  },
  {
    template: "Dose-to-units calculator",
    path: "/tools/dose-calculator",
    expectedH1: /Dose-to-units calculator/i,
  },
  {
    template: "Unit converter",
    path: "/tools/unit-converter",
    expectedH1: /Unit converter/i,
  },
  {
    template: "Legal-status tracker",
    path: "/tools/legal-status",
    expectedH1: /Legal-status tracker/i,
  },
  {
    template: "Glossary hub",
    path: "/glossary",
    expectedH1: /^Peptide glossary$/i,
  },
  {
    template: "Glossary term",
    path: "/glossary/reconstitution",
    expectedH1: /^Reconstitution$/i,
  },
  { template: "Guides hub", path: "/guides", expectedH1: /^Peptide guides$/i },
  {
    template: "Guide detail",
    path: "/guides/how-to-reconstitute-peptides",
    expectedH1: /^How peptide reconstitution maths works$/i,
  },
  {
    template: "News hub",
    path: "/news",
    expectedH1: /^Regulatory updates & research news$/i,
  },
  {
    template: "News detail",
    path: "/news/hhs-draft-503a-peptide-policy-october-2026",
    expectedH1: /HHS draft 503A enforcement-discretion notice/i,
  },
  { template: "Trust: About", path: "/about", expectedH1: /^About My Peptide Guide$/i },
  {
    template: "Trust: Methodology",
    path: "/methodology",
    expectedH1: /^How we grade evidence and check facts$/i,
  },
  {
    template: "Trust: Editorial policy",
    path: "/editorial-policy",
    expectedH1: /^Editorial policy$/i,
  },
  {
    template: "Trust: Medical disclaimer",
    path: "/medical-disclaimer",
    expectedH1: /^Medical disclaimer$/i,
  },
  {
    template: "Trust: Reviewers",
    path: "/reviewers",
    expectedH1: /^Medical reviewers & editorial team$/i,
  },
  {
    template: "Trust: Author profile",
    path: "/authors/editorial-team",
    expectedH1: /^My Peptide Guide editorial team$/i,
  },
  {
    template: "Utility: Contact",
    path: "/contact",
    expectedH1: /^Contact & report an error$/i,
  },
  { template: "Utility: Privacy", path: "/privacy", expectedH1: /^Privacy policy$/i },
  { template: "Utility: Terms", path: "/terms", expectedH1: /^Terms of use$/i },
  {
    template: "Utility: FAQ",
    path: "/faq",
    expectedH1: /^Frequently asked questions$/i,
  },
  {
    template: "Utility: Corrections",
    path: "/corrections",
    expectedH1: /^Public corrections log$/i,
  },
  {
    template: "Newsletter: Confirm",
    path: "/newsletter/confirm",
    expectedH1: /^Confirm your subscription$/i,
  },
  {
    template: "Newsletter: Unsubscribe",
    path: "/newsletter/confirm/unsubscribe",
    expectedH1: /^Unsubscribe from the monthly brief$/i,
  },
];

test.describe("P0 public template smoke suite (PRD §6)", () => {
  for (const route of P0_TEMPLATE_ROUTES) {
    test(`${route.template} (${route.path}) renders HTTP 200, one H1, metadata, and zero console errors`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);

      await expect(page).toHaveTitle(/My Peptide Guide/);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        /.+/,
      );

      // Strictly one H1 per template
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveText(route.expectedH1);

      // Deferred SEO: no JSON-LD or OG image tags
      await expect(
        page.locator('script[type="application/ld+json"]'),
      ).toHaveCount(0);
      await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);

      expect(consoleErrors).toEqual([]);
    });
  }

  test("robots.txt disallows /admin and /api and omits sitemap while SEO is deferred", async ({
    request,
  }) => {
    const response = await request.get("/robots.txt");
    expect(response.status()).toBe(200);
    const text = await response.text();
    expect(text).toContain("Disallow: /admin");
    expect(text).toContain("Disallow: /api");
    expect(text).not.toMatch(/^Sitemap:/im);
  });
});
