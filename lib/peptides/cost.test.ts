import { describe, expect, it } from "vitest";
import {
  PRICE_CHECK_MAX_AGE_DAYS,
  costHref,
  daysSincePriceCheck,
  hasCostExplainer,
  overallPriceBounds,
} from "@/lib/peptides/cost";

const range = { channel: "List price", lowUsd: 100, highUsd: 300, unit: "per month" };

describe("hasCostExplainer", () => {
  it("needs copy, at least one range and a checked date", () => {
    expect(
      hasCostExplainer({
        costNotes: "## Prices\n\nText.",
        priceRanges: [range],
        priceCheckedDate: "2026-12-03T00:00:00.000Z",
      }),
    ).toBe(true);
    expect(
      hasCostExplainer({ costNotes: "  ", priceRanges: [range], priceCheckedDate: "2026-12-03" }),
    ).toBe(false);
    expect(
      hasCostExplainer({ priceRanges: [range], priceCheckedDate: "2026-12-03" }),
    ).toBe(false);
    expect(
      hasCostExplainer({ costNotes: "Text", priceRanges: [], priceCheckedDate: "2026-12-03" }),
    ).toBe(false);
    expect(
      hasCostExplainer({ costNotes: "Text", priceRanges: [range], priceCheckedDate: null }),
    ).toBe(false);
  });
});

describe("cost helpers", () => {
  it("builds the cost page path", () => {
    expect(costHref("semaglutide")).toBe("/peptides/semaglutide/cost");
  });

  it("finds the lowest and highest figure across ranges", () => {
    expect(overallPriceBounds([])).toBeNull();
    expect(
      overallPriceBounds([
        range,
        { ...range, lowUsd: 40, highUsd: 90 },
        { ...range, lowUsd: 500, highUsd: 800 },
      ]),
    ).toEqual({ lowUsd: 40, highUsd: 800 });
  });

  it("counts whole days since the price check", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    expect(daysSincePriceCheck("2026-12-03", now)).toBe(7);
    expect(daysSincePriceCheck(new Date("2026-12-09T18:00:00.000Z"), now)).toBe(0);
    expect(daysSincePriceCheck(null, now)).toBeNull();
    expect(daysSincePriceCheck(undefined, now)).toBeNull();
    expect(daysSincePriceCheck("not a date", now)).toBeNull();
    expect(PRICE_CHECK_MAX_AGE_DAYS).toBeGreaterThan(0);
  });
});
