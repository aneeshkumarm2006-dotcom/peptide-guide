import { describe, expect, it } from "vitest";
import { MIN_MEASURABLE_UNITS, computeDraw, type DrawInput } from "./draw";

function draw(overrides: Partial<DrawInput>) {
  return computeDraw({
    dose: 250,
    concentrationPerMl: 2500,
    basis: "mass",
    syringe: "U-100",
    ...overrides,
  });
}

const codes = (result: ReturnType<typeof draw>) =>
  result.warnings.map((warning) => warning.code);

describe("computeDraw: a clean draw", () => {
  // Hand-worked: 2,500 mcg/mL ÷ 100 units/mL = 25 mcg per unit.
  // 250 mcg ÷ 25 mcg/unit = 10 units = 0.1 mL.
  it("gives units and mL with no warnings", () => {
    const result = draw({});
    expect(result).toMatchObject({
      unitsExact: 10,
      unitsToDraw: 10,
      mlToDraw: 0.1,
      splitDraws: null,
      roundedOptions: null,
      warnings: [],
      syringe: "U-100",
      basis: "mass",
    });
  });

  it("treats exactly 2 units, and a full syringe, as fine", () => {
    // 50 mcg ÷ 25 mcg/unit = 2 units exactly.
    expect(codes(draw({ dose: 50 }))).toEqual([]);
    // 2,500 mcg ÷ 25 = 100 units, which is exactly U-100 capacity.
    expect(codes(draw({ dose: 2500 }))).toEqual([]);
    expect(MIN_MEASURABLE_UNITS).toBe(2);
  });

  it("is not thrown off by float noise near a whole number", () => {
    // Inputs built from decimals that don't sit exactly in binary (0.3 × 100,
    // 0.1 × 30,000). The draw must still be exactly 1 unit and read 0.01 mL.
    const result = draw({ dose: 0.3 * 100, concentrationPerMl: 0.1 * 30000 });
    expect(result.unitsExact).toBe(1);
    expect(result.mlToDraw).toBe(0.01);
  });
});

describe("computeDraw: low volume", () => {
  // 100 mcg at 10,000 mcg/mL = 100 mcg per unit, so 1 unit.
  it("warns under 2 units", () => {
    const result = draw({ dose: 100, concentrationPerMl: 10_000 });
    expect(result.unitsExact).toBe(1);
    expect(codes(result)).toEqual(["low-volume"]);
    expect(result.warnings[0].message).toContain("hard to measure");
    expect(result.warnings[0].message).toContain("U-100");
  });

  it("warns for fractions of a unit and still reports the maths", () => {
    // 30 mcg at 10,000 mcg/mL = 0.3 units, which also falls between marks.
    const result = draw({ dose: 30, concentrationPerMl: 10_000 });
    expect(result.unitsExact).toBe(0.3);
    expect(result.mlToDraw).toBe(0.003);
    expect(codes(result)).toEqual(["low-volume", "non-integer-units"]);
    // Never suggests drawing zero units.
    expect(result.roundedOptions?.half.units).toBe(0.5);
    expect(result.roundedOptions?.whole.units).toBe(1);
  });
});

describe("computeDraw: over capacity", () => {
  // 2,500 mcg at 5,000 mcg/mL (50 mcg/unit) = 50 units, but U-30 holds 30.
  // ceil(50 / 30) = 2 draws of 25 units.
  it("warns and suggests splitting into N draws", () => {
    const result = draw({
      dose: 2500,
      concentrationPerMl: 5000,
      syringe: "U-30",
    });
    expect(result.unitsExact).toBe(50);
    expect(result.splitDraws).toEqual({ count: 2, unitsPerDraw: 25 });
    expect(codes(result)).toEqual(["over-capacity"]);
    expect(result.warnings[0].message).toContain("Split into 2 draws of 25 units");
  });

  it("counts a third draw when two aren't enough", () => {
    // 80 units on a U-30: ceil(80 / 30) = 3 draws of 26.67 units.
    const result = draw({
      dose: 4000,
      concentrationPerMl: 5000,
      syringe: "U-30",
    });
    expect(result.splitDraws).toEqual({ count: 3, unitsPerDraw: 26.67 });
  });

  it("uses each syringe's own capacity", () => {
    const params = { dose: 3000, concentrationPerMl: 5000 }; // 60 units
    expect(draw({ ...params, syringe: "U-100" }).splitDraws).toBeNull();
    expect(draw({ ...params, syringe: "U-50" }).splitDraws).toEqual({
      count: 2,
      unitsPerDraw: 30,
    });
  });
});

describe("computeDraw: non-integer units", () => {
  // Hand-worked: 100 mcg at 3,000 mcg/mL (30 mcg/unit) = 3.3333 units.
  // Nearest half: 3.5 units = 105 mcg (+5%). Nearest whole: 3 units = 90 mcg (-10%).
  it("offers the nearest half and whole units with the dose each delivers", () => {
    const result = draw({ dose: 100, concentrationPerMl: 3000 });
    expect(result.unitsExact).toBe(3.333333);
    expect(result.unitsToDraw).toBe(3.333);
    expect(result.mlToDraw).toBe(0.03333);
    expect(result.roundedOptions).toEqual({
      half: { units: 3.5, delivered: 105, percentDifference: 5 },
      whole: { units: 3, delivered: 90, percentDifference: -10 },
    });
    expect(codes(result)).toEqual(["non-integer-units"]);
    expect(result.warnings[0].message).toBe(
      "3.33 units falls between syringe marks. Nearest half unit: 3.5 (105 mcg, +5%). Nearest whole unit: 3 (90 mcg, -10%).",
    );
  });

  it("reports 0% when the half unit is exact", () => {
    // 250 mcg at 10,000 mcg/mL = 2.5 units. Half is exact, whole rounds up to 3.
    const result = draw({ dose: 250, concentrationPerMl: 10_000 });
    expect(result.roundedOptions?.half.percentDifference).toBe(0);
    expect(result.roundedOptions?.whole).toMatchObject({
      units: 3,
      delivered: 300,
      percentDifference: 20,
    });
    expect(result.warnings[0].message).toContain("(250 mcg, 0%)");
  });

  it("does not warn when the draw is within rounding of a whole number", () => {
    // 7.002 units: inside the 0.005 tolerance.
    expect(codes(draw({ dose: 7.002 * 25 }))).toEqual([]);
    expect(codes(draw({ dose: 7.01 * 25 }))).toEqual(["non-integer-units"]);
  });

  it("labels IU draws in IU", () => {
    // 100 IU at 3,000 IU/mL (30 IU/unit) = 3.33 units.
    const result = draw({ dose: 100, concentrationPerMl: 3000, basis: "iu" });
    expect(result.basis).toBe("iu");
    expect(result.warnings[0].message).toContain("(105 IU, +5%)");
  });
});

describe("computeDraw: several warnings at once", () => {
  it("reports over-capacity and non-integer together", () => {
    // 35,000 mcg at 30,000 mcg/mL (300 mcg/unit) = 116.67 units on a U-100.
    const result = draw({ dose: 35_000, concentrationPerMl: 30_000 });
    expect(result.unitsExact).toBe(116.666667);
    expect(codes(result)).toEqual(["over-capacity", "non-integer-units"]);
    expect(result.splitDraws).toEqual({ count: 2, unitsPerDraw: 58.33 });
    // 116.5 units = 34,950 mcg (-0.1%). 117 units = 35,100 mcg (+0.3%).
    expect(result.roundedOptions?.half).toEqual({
      units: 116.5,
      delivered: 34_950,
      percentDifference: -0.1,
    });
    expect(result.roundedOptions?.whole).toEqual({
      units: 117,
      delivered: 35_100,
      percentDifference: 0.3,
    });
  });
});
