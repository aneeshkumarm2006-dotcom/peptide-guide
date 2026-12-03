import { describe, expect, it } from "vitest";
import {
  costToChecklistInput,
  peptideToChecklistInput,
  perVialToChecklistInput,
} from "@/lib/admin/checklist-mappers";
import {
  checkPeptideExtraPages,
  runPeptidePublishChecklist,
} from "@/lib/admin/peptide-publish";
import { PER_VIAL_MIN_WORDS } from "@/lib/admin/config";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import { PRICE_CHECK_MAX_AGE_DAYS } from "@/lib/peptides/cost";

const NOW = new Date("2026-12-10T00:00:00.000Z");
const options = { now: NOW };

function words(count: number): string {
  return Array.from({ length: count }, (_, i) => `word${i + 1}`).join(" ");
}

const cost = (overrides: Record<string, unknown> = {}) =>
  runPrePublishChecklist(
    {
      entityType: "cost",
      title: "Semaglutide cost",
      metaDescription: "Price ranges for semaglutide.",
      markdown: "## Prices\n\nPlain explanation of the ranges.",
      priceRanges: [
        { sourceLabel: "NADAC survey", sourceUrl: "https://www.cms.gov/example" },
      ],
      priceCheckedDate: "2026-12-03",
      ...overrides,
    },
    options,
  );

const costCheck = (result: ReturnType<typeof cost>) =>
  result.checks.find((check) => check.id === "cost-price-data");

describe("cost-explainer checklist", () => {
  it("passes with a sourced range and a recent checked date", () => {
    const result = cost();
    expect(costCheck(result)?.status).toBe("pass");
    expect(result.canPublish).toBe(true);
  });

  it("pluralises the pass message for several ranges", () => {
    const result = cost({
      priceRanges: [
        { sourceUrl: "https://www.cms.gov/a" },
        { sourceLabel: "Survey", sourceUrl: "https://www.cms.gov/b" },
      ],
    });
    expect(costCheck(result)).toMatchObject({ status: "pass" });
    expect(costCheck(result)?.message).toContain("2 price ranges");
  });

  it("fails with no ranges, no date, or a range with no named source", () => {
    expect(costCheck(cost({ priceRanges: [] }))).toMatchObject({
      status: "fail",
    });
    expect(costCheck(cost({ priceRanges: [] }))?.message).toContain(
      "add at least one price range",
    );
    expect(costCheck(cost({ priceCheckedDate: null }))?.message).toContain(
      "date the prices were checked",
    );
    expect(costCheck(cost({ priceCheckedDate: "garbage" }))?.status).toBe("fail");

    const unsourced = cost({
      priceRanges: [{ sourceUrl: "  " }, { sourceLabel: "" }],
    });
    expect(costCheck(unsourced)?.status).toBe("fail");
    expect(costCheck(unsourced)?.message).toContain("2 price ranges have no named source");
    expect(unsourced.canPublish).toBe(false);

    const single = cost({ priceRanges: [{}] });
    expect(costCheck(single)?.message).toContain("1 price range has no named source");
  });

  it("accepts a Date for the checked date", () => {
    expect(
      costCheck(cost({ priceCheckedDate: new Date("2026-12-03") }))?.status,
    ).toBe("pass");
  });

  it("warns when the prices are old or a source has no link", () => {
    const old = cost({ priceCheckedDate: "2026-01-01" });
    expect(costCheck(old)?.status).toBe("warning");
    expect(costCheck(old)?.message).toContain(`over ${PRICE_CHECK_MAX_AGE_DAYS}`);
    expect(old.canPublish).toBe(true);

    const noLink = cost({ priceRanges: [{ sourceLabel: "NADAC survey" }] });
    expect(costCheck(noLink)?.status).toBe("warning");
    expect(costCheck(noLink)?.message).toContain("1 price range has a source name but no link");
    const noLinks = cost({
      priceRanges: [{ sourceLabel: "A" }, { sourceLabel: "B" }],
    });
    expect(costCheck(noLinks)?.message).toContain("2 price ranges have a source name but no link");
  });

  it("uses the current date when none is passed", () => {
    const result = runPrePublishChecklist({
      entityType: "cost",
      title: "Cost",
      metaDescription: "Prices.",
      markdown: "## Prices\n\nText.",
      priceRanges: [{ sourceLabel: "Survey", sourceUrl: "https://www.cms.gov/a" }],
      priceCheckedDate: "2000-01-01",
    });
    expect(costCheck(result)?.status).toBe("warning");
  });

  it("blocks a source link on a seller domain", () => {
    const result = runPrePublishChecklist(
      {
        entityType: "cost",
        title: "Cost",
        metaDescription: "Prices.",
        markdown: "## Prices\n\nText.",
        sourceUrls: ["https://peptide-shop.example/buy"],
        priceRanges: [
          { sourceLabel: "Shop", sourceUrl: "https://peptide-shop.example/buy" },
        ],
        priceCheckedDate: "2026-12-03",
      },
      options,
    );
    expect(result.canPublish).toBe(false);
    expect(result.blockers.map((b) => b.id)).toContain("outbound-links");
  });
});

describe("checklist mappers", () => {
  it("maps cost copy, ranges and sources", () => {
    const input = costToChecklistInput({
      name: "Semaglutide",
      costNotes: "## Prices\n\nText.",
      costMetaDescription: "Meta.",
      priceRanges: [
        {
          channel: "List",
          lowUsd: 1,
          highUsd: 2,
          unit: "per month",
          sourceUrl: "https://www.cms.gov/a",
          sourceLabel: "CMS",
        },
      ],
      priceCheckedDate: new Date("2026-12-03"),
    });
    expect(input).toMatchObject({
      entityType: "cost",
      title: "Semaglutide cost",
      metaDescription: "Meta.",
      markdown: "## Prices\n\nText.",
      sourceUrls: ["https://www.cms.gov/a"],
    });
    expect(costToChecklistInput({})).toMatchObject({
      title: "",
      metaDescription: "",
      markdown: "",
      priceRanges: [],
      priceCheckedDate: null,
    });
  });

  it("maps a per-vial entry", () => {
    expect(
      perVialToChecklistInput(
        { name: "BPC-157", reviewer: "abc", lastReviewed: new Date("2026-12-01") },
        { vialMg: 5, notes: "Body", metaDescription: "Meta" },
      ),
    ).toMatchObject({
      entityType: "per-vial",
      title: "BPC-157 5 mg vial",
      markdown: "Body",
      metaDescription: "Meta",
      reviewer: "abc",
    });
    expect(perVialToChecklistInput({}, {})).toMatchObject({
      title: "",
      markdown: "",
      metaDescription: "",
      reviewer: null,
      lastReviewed: null,
    });
  });

  it("adds cost copy, per-vial notes and price sources to the profile check", () => {
    const input = peptideToChecklistInput({
      name: "X",
      costNotes: "Cost words",
      perVialNotes: [{ vialMg: 5, notes: "Vial words", status: "draft" }],
      priceRanges: [
        { channel: "a", lowUsd: 1, highUsd: 2, unit: "u", sourceUrl: "https://www.cms.gov/a" },
      ],
      halfLifeData: {
        hours: 1,
        citation: "c",
        sourceUrl: "https://dailymed.nlm.nih.gov/x",
      },
      mixedShelfLife: [
        { condition: "c", days: 1, citation: "c", sourceUrl: "https://dailymed.nlm.nih.gov/y" },
      ],
    });
    expect(input.additionalProse).toContain("Cost words");
    expect(input.additionalProse).toContain("Vial words");
    expect(input.sourceUrls).toEqual(
      expect.arrayContaining([
        "https://www.cms.gov/a",
        "https://dailymed.nlm.nih.gov/x",
        "https://dailymed.nlm.nih.gov/y",
      ]),
    );
  });
});

describe("peptide publish checklist", () => {
  const profile = {
    name: "BPC-157",
    metaDescription: "Profile meta.",
    summary: "Summary.",
    mechanism: "Mechanism.",
    halfLife: "Short.",
    body: "## Overview\n\nBody text.",
  };

  it("checks nothing extra when there is no cost copy or published vial entry", () => {
    expect(
      checkPeptideExtraPages({
        ...profile,
        perVialNotes: [{ vialMg: 5, notes: "", status: "draft" }],
      }),
    ).toEqual([]);
    const result = runPeptidePublishChecklist(profile);
    expect(result.canPublish).toBe(true);
  });

  it("blocks publishing when a published vial entry is under the word minimum", () => {
    const result = runPeptidePublishChecklist({
      ...profile,
      perVialNotes: [
        {
          vialMg: 5,
          notes: "## Short\n\nToo few words here.",
          metaDescription: "Meta.",
          status: "published",
        },
      ],
    });
    expect(result.canPublish).toBe(false);
    const blocker = result.blockers.find((b) => b.id === "per-vial-word-count");
    expect(blocker?.label).toBe("5 mg page: Per-vial unique copy");
  });

  it("passes a published vial entry with enough words and a meta description", () => {
    const result = runPeptidePublishChecklist({
      ...profile,
      perVialNotes: [
        {
          vialMg: 5,
          notes: `## Notes\n\n${words(PER_VIAL_MIN_WORDS)}`,
          metaDescription: "Meta.",
          status: "published",
        },
      ],
    });
    expect(result.canPublish).toBe(true);
    // The medical-review warning is reported once, on the profile.
    expect(result.checks.filter((c) => c.id === "medical-review")).toHaveLength(1);
  });

  it("blocks publishing when cost copy exists without sourced price data", () => {
    const result = runPeptidePublishChecklist(
      {
        ...profile,
        costNotes: "## Prices\n\nPlain words.",
        costMetaDescription: "Cost meta.",
        priceRanges: [{ channel: "a", lowUsd: 1, highUsd: 2, unit: "u" }],
        priceCheckedDate: new Date("2026-12-03"),
      },
      options,
    );
    expect(result.canPublish).toBe(false);
    expect(result.blockers.map((b) => b.label)).toContain("Cost page: Cost data");
  });

  it("passes cost copy with a sourced range", () => {
    const result = runPeptidePublishChecklist(
      {
        ...profile,
        costNotes: "## Prices\n\nPlain words.",
        costMetaDescription: "Cost meta.",
        priceRanges: [
          {
            channel: "a",
            lowUsd: 1,
            highUsd: 2,
            unit: "u",
            sourceLabel: "Survey",
            sourceUrl: "https://www.cms.gov/a",
          },
        ],
        priceCheckedDate: new Date("2026-12-03"),
      },
      options,
    );
    expect(result.canPublish).toBe(true);
  });
});
