import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { firstDetailHref } from "./helpers/links";

/**
 * Axe on every public template at desktop and mobile widths, plus keyboard and
 * focus-ring checks on the three performance-budget templates. Detail pages are
 * discovered from their index pages so the specs do not depend on slugs or counts.
 */
// One worker per file: these specs are CPU-heavy (axe loops, CPU throttling) and
// would otherwise starve the older specs that run beside them.
test.describe.configure({ mode: "serial" });

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 860 },
  { name: "mobile", width: 375, height: 812 },
] as const;

const FIXED_TEMPLATES = [
  "/",
  "/peptides",
  "/categories",
  "/compare",
  "/glossary",
  "/guides",
  "/news",
  "/tools",
  "/tools/reconstitution-calculator",
  "/tools/dose-calculator",
  "/tools/unit-converter",
  "/tools/legal-status",
  "/about",
  "/faq",
  "/contact",
  "/privacy",
  "/terms",
  "/medical-disclaimer",
  "/editorial-policy",
  "/methodology",
  "/corrections",
  "/reviewers",
  "/newsletter/confirm",
  "/newsletter/confirm/unsubscribe",
  "/authors/editorial-team",
  "/admin/login",
] as const;

const DETAIL_TEMPLATES = [
  { index: "/peptides", prefix: "/peptides/" },
  { index: "/categories", prefix: "/categories/" },
  { index: "/compare", prefix: "/compare/" },
  { index: "/glossary", prefix: "/glossary/" },
  { index: "/guides", prefix: "/guides/" },
  { index: "/news", prefix: "/news/" },
  { index: "/reviewers", prefix: "/reviewers/" },
] as const;

async function axeSeriousOrCritical(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(" ")),
    }));
}

test.describe("axe: zero serious or critical issues on every template (S9)", () => {
  test.setTimeout(180_000);

  for (const viewport of VIEWPORTS) {
    test(`fixed templates at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const failures: Record<string, unknown> = {};
      for (const path of FIXED_TEMPLATES) {
        const response = await page.goto(path);
        expect(response?.status(), path).toBe(200);
        await page.waitForLoadState("domcontentloaded");
        const issues = await axeSeriousOrCritical(page);
        if (issues.length > 0) failures[path] = issues;
      }
      expect(failures).toEqual({});
    });

    test(`detail templates at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const failures: Record<string, unknown> = {};
      const visited: string[] = [];
      for (const { index, prefix } of DETAIL_TEMPLATES) {
        const href = await firstDetailHref(page, index, prefix);
        if (!href) continue;
        const response = await page.goto(href);
        expect(response?.status(), href).toBe(200);
        visited.push(href);
        const issues = await axeSeriousOrCritical(page);
        if (issues.length > 0) failures[href] = issues;
      }
      expect(visited.length).toBeGreaterThanOrEqual(4);
      expect(failures).toEqual({});
    });

    test(`404 page at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const response = await page.goto("/this-page-does-not-exist-s9");
      expect(response?.status()).toBe(404);
      expect(await axeSeriousOrCritical(page)).toEqual([]);
    });
  }
});

/**
 * Does the focused element show a focus indicator? Counts an outline, a box-shadow
 * ring, or (for inputs wrapped in a field) a ring or border-colour change on the
 * element or one of its three nearest ancestors that disappears on blur.
 */
async function focusIndicator(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;

    const signature = (node: HTMLElement) => {
      const parts: string[] = [];
      let current: HTMLElement | null = node;
      for (let depth = 0; depth < 4 && current; depth += 1) {
        const style = getComputedStyle(current);
        parts.push(
          [
            style.boxShadow,
            style.outlineStyle,
            style.outlineWidth,
            style.borderTopColor,
          ].join("|"),
        );
        current = current.parentElement;
      }
      return parts;
    };

    const style = getComputedStyle(el);
    const ownOutline =
      style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 1;
    const ownRing = style.boxShadow !== "none" && style.boxShadow !== "";

    let changesOnFocus = false;
    if (!ownOutline && !ownRing) {
      const focused = signature(el);
      el.blur();
      const blurred = signature(el);
      el.focus();
      changesOnFocus = focused.some((value, index) => value !== blurred[index]);
    }

    const label =
      el.getAttribute("aria-label") ||
      el.textContent?.trim().slice(0, 40) ||
      el.getAttribute("href") ||
      el.getAttribute("id") ||
      el.tagName;
    return {
      tag: el.tagName,
      label,
      visible: ownOutline || ownRing || changesOnFocus,
    };
  });
}

test.describe("keyboard navigation and visible focus (S9)", () => {
  test.setTimeout(120_000);

  async function profilePath(page: Page): Promise<string> {
    const href = await firstDetailHref(page, "/peptides", "/peptides/");
    expect(href).not.toBeNull();
    return href as string;
  }

  test("skip link is the first stop and jumps to main content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });

  for (const target of [
    { name: "home", path: () => Promise.resolve("/") },
    { name: "calculator", path: () => Promise.resolve("/tools/reconstitution-calculator") },
    { name: "peptide profile", path: profilePath },
  ] as const) {
    test(`every tab stop on the ${target.name} page shows a focus indicator`, async ({
      page,
    }) => {
      const path = typeof target.path === "function" ? await target.path(page) : target.path;
      await page.goto(path);
      await page.waitForLoadState("networkidle");

      const missing: string[] = [];
      let stops = 0;
      for (let i = 0; i < 60; i += 1) {
        await page.keyboard.press("Tab");
        const info = await focusIndicator(page);
        if (!info) break;
        stops += 1;
        if (!info.visible) missing.push(`${info.tag}: ${info.label}`);
      }
      expect(stops).toBeGreaterThan(10);
      expect(missing).toEqual([]);
    });
  }

  test("search dialog opens from the keyboard, traps focus and closes with Escape", async ({
    page,
  }) => {
    await page.goto("/");
    const opener = page.getByRole("button", { name: /search/i }).first();
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
    const insideDialog = await page.evaluate(() =>
      Boolean(document.activeElement?.closest("[role=dialog]")),
    );
    expect(insideDialog).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });
});
