import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { generate } from "otplib";

interface DevAdminFixture {
  email: string;
  password: string;
  totpSecret: string;
}

const FIXTURE_PATH = path.join(process.cwd(), "e2e", ".fixtures", "admin.json");

function loadDevAdminFixture(): DevAdminFixture {
  if (!existsSync(FIXTURE_PATH)) {
    throw new Error(
      `Missing ${FIXTURE_PATH}. Run "pnpm create-admin -- --dev-fixture" before running admin Playwright tests.`,
    );
  }
  const raw = readFileSync(FIXTURE_PATH, "utf8");
  const parsed = JSON.parse(raw) as Partial<DevAdminFixture>;
  if (!parsed.email || !parsed.password || !parsed.totpSecret) {
    throw new Error(`Invalid admin fixture format in ${FIXTURE_PATH}.`);
  }
  return {
    email: parsed.email,
    password: parsed.password,
    totpSecret: parsed.totpSecret,
  };
}

async function signInAsAdmin(page: Page): Promise<void> {
  const fixture = loadDevAdminFixture();
  await page.goto("/admin/login");
  await page.getByLabel(/Email/i).fill(fixture.email);
  await page.getByLabel(/Password/i).fill(fixture.password);
  await page.getByRole("button", { name: "Continue" }).click();

  const totpInput = page.getByLabel(/Authenticator code/i);
  await expect(totpInput).toBeVisible();

  const totpCode = await generate({ secret: fixture.totpSecret });
  await totpInput.fill(totpCode);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test.describe.configure({ mode: "serial" });

test("admin creates a draft glossary term, checks pre-publish guardrails, publishes live, renames slug for 301 redirect, and unpublishes", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAsAdmin(page);

  const uniqueSuffix = String(Date.now()).slice(-6);
  const initialSlug = `e2e-lyophilised-cake-${uniqueSuffix}`;
  const renamedSlug = `e2e-freeze-dried-cake-${uniqueSuffix}`;
  const termTitle = `E2E Lyophilised Cake ${uniqueSuffix}`;

  // 1. Open new glossary term editor
  await page.goto("/admin/glossary");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Glossary");
  await page.getByTestId("new-record-button").click();
  await expect(page).toHaveURL(/\/admin\/glossary\/new$/);

  // D2 rule: "Mark reviewed today" is disabled when no reviewer is linked
  const markReviewedBtn = page.getByRole("button", {
    name: "Mark reviewed today",
  });
  await expect(markReviewedBtn).toBeDisabled();

  // Pre-publish checklist blocks publish while meta description is empty
  const publishBtn = page.getByRole("button", { name: "Publish" });
  await expect(publishBtn).toBeDisabled();

  // Fill term, slug, definition, and body with a disallowed vendor link first
  await page.getByLabel(/^Term/).fill(termTitle);
  await page.getByLabel(/^Slug/).fill(initialSlug);
  await page
    .getByLabel(/One-sentence definition/i)
    .fill(
      "The dry porous solid left in a vial after freeze-drying a peptide solution.",
    );
  await page
    .getByLabel(/Meta description/i)
    .fill(
      "Plain-English definition of a lyophilised peptide cake and what it looks like before reconstitution.",
    );

  const markdownBox = page.getByLabel("Glossary Markdown body");
  await markdownBox.fill(
    "## What it looks like\n\nNever buy from [UnapprovedVendor](https://peptideshop.example/vials).",
  );

  // Outbound-link blocker fires and keeps Publish disabled
  await expect(
    page.locator(
      '[data-check-id="outbound-links"][data-check-status="fail"]',
    ),
  ).toBeVisible();
  await expect(publishBtn).toBeDisabled();

  // Replace with valid Markdown using custom :::takeaways block and allowlisted PubMed URL
  await markdownBox.fill(
    [
      ":::takeaways[At a glance]",
      "- Freeze-drying removes water so fragile peptide chains stay stable during storage.",
      "- A uniform white cake dissolves quickly once diluent is added.",
      ":::",
      "",
      "## How freeze-drying works",
      "",
      "Lyophilisation freezes the vial and lowers pressure so ice sublimates directly to vapour. See [PubMed overview](https://pubmed.ncbi.nlm.nih.gov/33567185/) for stability context.",
    ].join("\n"),
  );

  // Live preview renders custom :::takeaways block using public renderer
  const livePreview = page.getByTestId("markdown-live-preview");
  await expect(
    livePreview.locator('[data-md-block="takeaways"]'),
  ).toBeVisible();
  await expect(livePreview).toContainText("How freeze-drying works");

  // Medical review check is warning-only while D2 is open (REQUIRE_REVIEWER_TO_PUBLISH = false)
  await expect(
    page.locator(
      '[data-check-id="medical-review"][data-check-status="warning"]',
    ),
  ).toBeVisible();
  await expect(publishBtn).toBeEnabled();

  // 2. Save as draft first
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/admin\/glossary\/[a-f0-9]{24}/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Edit glossary term" }),
  ).toBeVisible();
  const statusBadge = page.locator('[data-testid="editor-status-badge"]:visible');
  await expect(statusBadge).toHaveText("Draft");
  const editUrl = page.url().split("?")[0]!;

  // Verify draft is NOT live publicly (HTTP 404)
  const draftPublicRes = await page.request.get(`/glossary/${initialSlug}`);
  expect(draftPublicRes.status()).toBe(404);

  // 3. Publish the glossary term
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(
    page.locator('[data-testid="editor-feedback-success"]:visible'),
  ).toBeVisible();
  await expect(statusBadge).toHaveText("Published");

  // Verify it is LIVE on the public glossary route
  const liveRes = await page.goto(`/glossary/${initialSlug}`);
  expect(liveRes?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText(termTitle);
  await expect(page.locator('[data-md-block="takeaways"]')).toBeVisible();
  await expect(page.getByText("Medical review pending")).toHaveCount(0);

  // 4. Edit the slug and verify an automatic 301 redirect is created and works
  await page.goto(editUrl);
  await page.getByLabel(/^Slug/).fill(renamedSlug);
  await page.getByRole("button", { name: "Save published changes" }).click();

  const redirectNotice = page.locator(
    '[data-testid="editor-feedback-success"]:visible',
  );
  await expect(redirectNotice).toBeVisible();
  await expect(redirectNotice).toContainText(
    `301 /glossary/${initialSlug} -> /glossary/${renamedSlug}`,
  );

  // Hit the old URL without following redirects: must return 301 -> new slug
  const redirectRes = await page.request.get(`/glossary/${initialSlug}`, {
    maxRedirects: 0,
  });
  expect(redirectRes.status()).toBe(301);
  expect(redirectRes.headers()["location"]).toMatch(
    new RegExp(`/glossary/${renamedSlug}$`),
  );

  // Follow the new URL: must return 200 with the live glossary term
  const renamedLiveRes = await page.goto(`/glossary/${renamedSlug}`);
  expect(renamedLiveRes?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveText(termTitle);

  // 5. Unpublish and verify it is gone publicly (HTTP 404)
  await page.goto(editUrl);
  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(statusBadge).toHaveText("Draft");

  const unpublishedRes = await page.request.get(`/glossary/${renamedSlug}`);
  expect(unpublishedRes.status()).toBe(404);

  // 6. Clean up test glossary term + auto-created redirect so DB stays spotless
  await page.getByRole("button", { name: "Delete record" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page).toHaveURL(/\/admin\/glossary$/);

  await page.goto(`/admin/redirects?q=${encodeURIComponent(initialSlug)}`);
  const redirectRowLink = page
    .getByRole("link", { name: `/glossary/${initialSlug}` })
    .first();
  await expect(redirectRowLink).toBeVisible();
  await redirectRowLink.click();
  await expect(page).toHaveURL(/\/admin\/redirects\/[a-f0-9]{24}$/);
  await page.getByRole("button", { name: "Delete record" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page).toHaveURL(/\/admin\/redirects$/);

  expect(consoleErrors).toEqual([]);
});

test("admin list screens, subscribers CSV export, peptide editor, axe AA, and 375px layout work cleanly", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAsAdmin(page);

  // Subscribers list + authenticated CSV export
  await page.goto("/admin/subscribers");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Subscribers",
  );
  await expect(page.getByTestId("subscribers-csv-export")).toBeVisible();

  const csvRes = await page.request.get("/api/admin/subscribers/export");
  expect(csvRes.status()).toBe(200);
  expect(csvRes.headers()["content-type"]).toContain("text/csv");
  const csvBody = await csvRes.text();
  expect(csvBody.split(/\r?\n/)[0]).toBe(
    "email,status,sourcePage,createdAt,confirmedAt,unsubscribedAt",
  );

  // Peptide list search + edit seeded semaglutide
  await page.goto("/admin/peptides?q=semaglutide&status=published");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Peptides");
  const semaLink = page.getByRole("link", { name: "Semaglutide" }).first();
  await expect(semaLink).toBeVisible();

  // WCAG 2.1 AA check on list screen at 1280px
  const listAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    listAxe.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    ),
  ).toEqual([]);

  // Open seeded semaglutide editor
  await semaLink.click();
  await expect(page).toHaveURL(/\/admin\/peptides\/[a-f0-9]{24}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Edit peptide profile",
  );
  await expect(page.getByTestId("markdown-live-preview")).toBeVisible();
  await expect(page.getByTestId("pre-publish-checklist")).toBeVisible();

  // WCAG 2.1 AA check on peptide edit screen at 1280px
  const editAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    editAxe.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    ),
  ).toEqual([]);

  // Mobile 375px horizontal overflow check on both list and edit screens
  await page.setViewportSize({ width: 375, height: 812 });
  const editOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(editOverflow).toBe(false);

  await page.goto("/admin/peptides");
  const listOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(listOverflow).toBe(false);

  expect(consoleErrors).toEqual([]);
});
