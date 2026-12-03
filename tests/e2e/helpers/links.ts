import type { Page } from "@playwright/test";

/**
 * Finds the first detail-page link under `prefix` (for example `/peptides/`) on
 * an index page. Keeps the specs count- and slug-agnostic while seed content changes.
 */
export async function firstDetailHref(
  page: Page,
  indexPath: string,
  prefix: string,
): Promise<string | null> {
  await page.goto(indexPath);
  const hrefs = await page
    .locator(`main a[href^="${prefix}"]`)
    .evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute("href") ?? ""),
    );
  const match = hrefs.find(
    (href) => href.length > prefix.length && !href.includes("#") && !href.includes("?"),
  );
  return match ?? null;
}
