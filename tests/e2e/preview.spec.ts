import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("design system preview renders with single H1, interactive components, and zero console errors", async ({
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

  const response = await page.goto("/dev/preview");
  expect(response?.status()).toBe(200);

  await expect(page).toHaveTitle(/Design system preview/);

  // Exactly one H1 on the page
  const headings = page.locator("h1");
  await expect(headings).toHaveCount(1);

  // Syringe SVGs render with accessible role="img" labels
  await expect(
    page.getByRole("img", { name: /U-100 insulin syringe/i }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /U-50 insulin syringe/i }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /U-30 insulin syringe/i }).first(),
  ).toBeVisible();

  // Interactive ChainBuilder preset & tabs
  await page.getByRole("button", { name: /Semaglutide\s*31/i }).click();
  await expect(page.getByText("Polypeptide")).toBeVisible();
  await expect(page.getByText(/30 peptide bonds/i)).toBeVisible();

  await page.getByRole("tab", { name: "Lock and key" }).click();
  const dockBtn = page.getByRole("button", { name: "Dock the peptide" });
  await expect(dockBtn).toBeVisible();
  await dockBtn.click();
  await expect(
    page.getByRole("button", { name: "Reset diagram" }),
  ).toBeVisible();

  // Interactive LegalTrackerTable status filter
  const filterGroup = page.getByRole("group", {
    name: "Filter by legal status",
  });
  const trackerRegion = page.getByRole("region", {
    name: "Peptide legal-status tracker",
  });
  await filterGroup.getByRole("button", { name: "Research only" }).click();
  await expect(
    trackerRegion.getByRole("link", { name: "BPC-157", exact: true }),
  ).toBeVisible();
  await expect(
    trackerRegion.getByRole("link", { name: "Semaglutide", exact: true }),
  ).toBeHidden();
  await filterGroup.getByRole("button", { name: "All" }).click();
  await expect(
    trackerRegion.getByRole("link", { name: "Semaglutide", exact: true }),
  ).toBeVisible();

  expect(consoleErrors).toEqual([]);
});

test("design system preview passes axe accessibility scan with zero serious or critical issues", async ({
  page,
}) => {
  await page.goto("/dev/preview");
  await page.waitForLoadState("networkidle");

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  const seriousOrCritical = results.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );

  expect(
    seriousOrCritical,
    `Axe serious/critical violations:\n${JSON.stringify(seriousOrCritical, null, 2)}`,
  ).toEqual([]);
});

test("mobile layout at 375px has no page horizontal overflow and mobile menu traps focus and closes on Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dev/preview");

  // Check page-level horizontal overflow
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(hasOverflow).toBe(false);

  // Open mobile navigation drawer (verify button sits cleanly inside 375px viewport)
  const openButton = page.getByRole("button", {
    name: "Open navigation menu",
  });
  await expect(openButton).toBeVisible();
  const box = await openButton.boundingBox();
  expect(box).not.toBeNull();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375);
  await openButton.click();

  const dialog = page.getByRole("dialog", { name: "Site navigation" });
  await expect(dialog).toBeVisible();

  // Press Escape to close and restore focus
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(openButton).toBeFocused();
});
