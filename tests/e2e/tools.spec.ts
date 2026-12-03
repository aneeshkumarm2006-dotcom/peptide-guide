import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { calculateReconstitution } from "@/lib/calc";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { LEGAL_STATUSES } from "@/lib/schemas/index";
import { readPublishedDbSnapshot } from "./helpers/db-counts";

const TOOL_ROUTES = [
  { path: "/tools", titlePattern: /Peptide Calculators and Tools/i },
  {
    path: "/tools/reconstitution-calculator",
    titlePattern: /Peptide Reconstitution Calculator/i,
  },
  {
    path: "/tools/dose-calculator",
    titlePattern: /Peptide Dose-to-Units Calculator/i,
  },
  {
    path: "/tools/unit-converter",
    titlePattern: /Peptide Unit Converter/i,
  },
  {
    path: "/tools/legal-status",
    titlePattern: /Peptide Legal-Status Tracker/i,
  },
] as const;

test.describe("Stage 5 calculators and tools", () => {
  for (const route of TOOL_ROUTES) {
    test(`${route.path} renders with one H1, zero console errors, and passes axe`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(route.titlePattern);
      await expect(page.locator("h1")).toHaveCount(1);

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
    });
  }

  test("reconstitution calculator computes expected units, supports blend mode & DB presets, and reproduces shared URL", async ({
    page,
    context,
  }) => {
    await page.goto("/tools/reconstitution-calculator");

    // Default starter state: 5 mg vial + 2 mL water + 250 mcg => 10 units, 20 doses
    const unitsOut = page.getByTestId("recon-units-output");
    await expect(unitsOut).toHaveText("10");
    await expect(page.getByTestId("recon-doses-output")).toContainText("20");

    // Free entry calculation: 10 mg vial + 4 mL water + 500 mcg dose on U-50 => 20 units, 20 doses
    await page.getByLabel("Vial amount").fill("10");
    await page.getByLabel("Water added").fill("4");
    await page.getByLabel("Target dose").fill("500");
    await page
      .getByRole("group", { name: "Syringe barrel size" })
      .getByRole("button", { name: /U-50/i })
      .click();

    await expect(unitsOut).toHaveText("20");
    await expect(page.getByTestId("recon-doses-output")).toContainText("20");

    // Verify URL synced via nuqs
    await expect
      .poll(() => new URL(page.url()).searchParams.get("vial"))
      .toBe("10");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("water"))
      .toBe("4");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("dose"))
      .toBe("500");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("syr"))
      .toBe("U-50");

    const sharedUrl = page.url();

    // Open shared URL in a fresh page and verify identical result & inputs
    const freshPage = await context.newPage();
    await freshPage.goto(sharedUrl);
    await expect(freshPage.getByTestId("recon-units-output")).toHaveText("20");
    await expect(freshPage.getByLabel("Vial amount")).toHaveValue("10");
    await expect(freshPage.getByLabel("Water added")).toHaveValue("4");
    await expect(freshPage.getByLabel("Target dose")).toHaveValue("500");
    await expect(
      freshPage
        .getByRole("group", { name: "Syringe barrel size" })
        .getByRole("button", { name: /U-50/i }),
    ).toHaveAttribute("aria-pressed", "true");
    await freshPage.close();

    // DB preset button works (computed from Sermorelin's live DB preset)
    const db = await readPublishedDbSnapshot();
    const sermorelinPreset = db.peptidesBySlug["sermorelin"]?.reconstitutionPreset;
    expect(sermorelinPreset).toBeTruthy();
    const expectedRecon = calculateReconstitution({
      vial: { value: sermorelinPreset!.vialMg, unit: "mg" },
      waterMl: sermorelinPreset!.waterMl,
      dose: { value: sermorelinPreset!.targetDoseMcg, unit: "mcg" },
      syringe: sermorelinPreset!.syringeType,
    });
    await page
      .getByRole("group", { name: "Peptide vial presets" })
      .getByRole("button", { name: /Sermorelin/i })
      .click();
    await expect(unitsOut).toHaveText(formatCalcNumber(expectedRecon.unitsToDraw));
    await expect(page.getByTestId("recon-doses-output")).toContainText(
      formatCalcNumber(expectedRecon.dosesPerVial, 0),
    );

    // Blend mode works (2 peptides in one vial)
    await page
      .getByRole("group", { name: "Calculator mode" })
      .getByRole("button", { name: /Blend/i })
      .click();
    await expect(page.getByRole("button", { name: /Add peptide/i })).toBeVisible();
    await expect(page.getByTestId("recon-units-output")).toBeVisible();

    // Print stylesheet isolates the print-card cleanly
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".print-card")).toBeVisible();
    await expect(page.locator("body > header")).toBeHidden();
    await expect(page.locator("body > footer")).toBeHidden();
    await page.emulateMedia({ media: "screen" });
  });

  test("dose-to-units calculator warns under 2 units and reproduces shared URL", async ({
    page,
  }) => {
    await page.goto("/tools/dose-calculator?dose=50&du=mcg&conc=5&cu=mg");
    await expect(page.getByTestId("dose-units-output")).toHaveText("1");
    await expect(page.locator('[data-calc-warning="low-volume"]')).toBeVisible();
  });

  test("unit converter converts mcg/mg and cited HGH IU factor, and shows note for hCG", async ({
    page,
  }) => {
    await page.goto("/tools/unit-converter?v=4&from=iu&to=mg&sub=hgh");
    await expect(page.getByTestId("conv-output")).toHaveText("1.33333");
    await expect(
      page
        .locator('[data-calc-result="unit-converter"]')
        .getByText(/1 mg = 3 IU/i),
    ).toBeVisible();

    await page.goto("/tools/unit-converter?v=500&from=iu&to=mg&sub=hcg");
    await expect(
      page.locator('[data-calc-result="unit-converter-unavailable"]'),
    ).toBeVisible();
    await expect(page.getByText(/No fixed IU-to-mass conversion/i)).toBeVisible();
  });

  test("legal-status tracker renders computed counts, filters by D7 status, and lists change log newest first", async ({
    page,
  }) => {
    const db = await readPublishedDbSnapshot();
    await page.goto("/tools/legal-status");

    // Summary count cards show exact computed counts from published DB entries
    for (const status of LEGAL_STATUSES) {
      await expect(
        page.locator(`[data-status-count="${status}"]`),
      ).toContainText(String(db.trackerRegulatoryCounts[status]));
    }

    const filterGroup = page.getByRole("group", {
      name: "Filter by legal status",
    });
    const trackerRegion = page.getByRole("region", {
      name: "Peptide legal-status tracker",
    });

    // Filter to Research only -> BPC-157 visible, Semaglutide hidden
    await filterGroup.getByRole("button", { name: "Research only" }).click();
    await expect(
      trackerRegion.getByRole("link", { name: "BPC-157", exact: true }),
    ).toBeVisible();
    await expect(
      trackerRegion.getByRole("link", { name: "Semaglutide", exact: true }),
    ).toBeHidden();

    // Filter to Restricted -> Ipamorelin visible, BPC-157 hidden
    await filterGroup.getByRole("button", { name: "Restricted" }).click();
    await expect(
      trackerRegion.getByRole("link", { name: "Ipamorelin", exact: true }),
    ).toBeVisible();
    await expect(
      trackerRegion.getByRole("link", { name: "BPC-157", exact: true }),
    ).toBeHidden();

    // Restore All -> all seeded entries visible
    await filterGroup.getByRole("button", { name: "All" }).click();
    await expect(
      trackerRegion.getByRole("link", { name: "Semaglutide", exact: true }),
    ).toBeVisible();
    await expect(
      trackerRegion.getByRole("link", { name: "Sermorelin", exact: true }),
    ).toBeVisible();

    // Change log dates sorted newest first
    const dates = await page
      .locator("section time[datetime]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("datetime") ?? ""));
    expect(dates.length).toBeGreaterThanOrEqual(4);
    const sorted = [...dates].sort((a, b) => b.localeCompare(a));
    expect(dates).toEqual(sorted);

    // Not legal advice notice visible
    await expect(page.getByText(/not legal or medical advice/i).first()).toBeVisible();
  });

  test("every tool page at 375 px has zero horizontal page overflow and syringe tick labels >= 11 px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    for (const route of TOOL_ROUTES) {
      await page.goto(route.path);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(
        hasOverflow,
        `Unexpected horizontal overflow at 375px on ${route.path}`,
      ).toBe(false);
    }

    // Verify calculator syringe at 375px renders vertically with tick labels >= 11 CSS px
    await page.goto("/tools/reconstitution-calculator");
    const verticalSyringe = page
      .locator('svg[data-syringe-orientation="vertical"]')
      .first();
    await expect(verticalSyringe).toBeVisible();

    const minTickFontPx = await verticalSyringe.evaluate((svg) => {
      const svgEl = svg as SVGSVGElement;
      const viewBox = svgEl.viewBox.baseVal;
      const rect = svgEl.getBoundingClientRect();
      const scale = rect.width / viewBox.width;
      const labels = Array.from(
        svgEl.querySelectorAll('text[data-syringe-tick-label="true"]'),
      );
      if (labels.length === 0) return 0;
      const sizes = labels.map((el) => {
        const attrSize = Number(el.getAttribute("font-size") ?? "0");
        return attrSize * scale;
      });
      return Math.min(...sizes);
    });

    expect(minTickFontPx).toBeGreaterThanOrEqual(11);
  });
});
