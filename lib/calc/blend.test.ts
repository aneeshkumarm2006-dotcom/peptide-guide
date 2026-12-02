import { describe, expect, it } from "vitest";
import { calculateBlend, type BlendInput } from "./blend";
import { CalcInputError } from "./errors";

function blend(overrides: Partial<BlendInput> = {}) {
  return calculateBlend({
    peptides: [
      { label: "Peptide A", vialMg: 5 },
      { label: "Peptide B", vialMg: 5 },
    ],
    waterMl: 2,
    anchorIndex: 0,
    dose: { value: 250, unit: "mcg" },
    syringe: "U-100",
    ...overrides,
  });
}

const codeOf = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error instanceof CalcInputError
      ? `${error.code}:${error.field}`
      : "other";
  }
  return "none";
};

describe("blend mode: hand-worked examples", () => {
  /*
   * Example B1: two peptides, equal amounts.
   * A 5 mg + B 5 mg in 2 mL water. Anchor A, dose 250 mcg, U-100.
   *   each is 2.5 mg/mL = 2,500 mcg/mL → 25 mcg per unit
   *   anchor: 250 ÷ 25 = 10 units = 0.1 mL
   *   B is delivered in the same ratio: 10 units × 25 mcg = 250 mcg
   *   doses per vial = 5,000 ÷ 250 = 20
   */
  it("B1. two equal peptides: 10 units delivers 250 mcg of each", () => {
    const result = blend();
    expect(result).toMatchObject({
      unitsToDraw: 10,
      mlToDraw: 0.1,
      dosesPerVial: 20,
      daysPerVial: null,
      anchorIndex: 0,
      anchorDoseMcg: 250,
      basis: "mass",
      warnings: [],
    });
    expect(result.components).toEqual([
      {
        index: 0,
        label: "Peptide A",
        vialMg: 5,
        isAnchor: true,
        mgPerMl: 2.5,
        mcgPerMl: 2500,
        mcgPerUnit: 25,
        deliveredMcg: 250,
        deliveredMg: 0.25,
        ratioToAnchor: 1,
      },
      {
        index: 1,
        label: "Peptide B",
        vialMg: 5,
        isAnchor: false,
        mgPerMl: 2.5,
        mcgPerMl: 2500,
        mcgPerUnit: 25,
        deliveredMcg: 250,
        deliveredMg: 0.25,
        ratioToAnchor: 1,
      },
    ]);
  });

  /*
   * Example B2: three peptides, anchor in the middle.
   * A 5 mg, B 10 mg, C 2.5 mg in 2 mL water. Anchor B, dose 500 mcg, U-100.
   *   B is 10 ÷ 2 = 5 mg/mL = 5,000 mcg/mL → 50 mcg per unit
   *   500 ÷ 50 = 10 units
   *   A: 10 units × (2,500 mcg/mL ÷ 100) = 10 × 25 = 250 mcg  (half of B)
   *   C: 10 units × (1,250 mcg/mL ÷ 100) = 10 × 12.5 = 125 mcg (quarter of B)
   *   doses per vial = 10,000 ÷ 500 = 20
   */
  it("B2. three peptides with the anchor in the middle", () => {
    const result = blend({
      peptides: [{ vialMg: 5 }, { vialMg: 10 }, { vialMg: 2.5 }],
      anchorIndex: 1,
      dose: { value: 500, unit: "mcg" },
      dosesPerWeek: 7,
    });
    expect(result.unitsToDraw).toBe(10);
    expect(result.dosesPerVial).toBe(20);
    expect(result.daysPerVial).toBe(20);
    expect(result.components.map((c) => c.deliveredMcg)).toEqual([250, 500, 125]);
    expect(result.components.map((c) => c.ratioToAnchor)).toEqual([0.5, 1, 0.25]);
    expect(result.components.map((c) => c.isAnchor)).toEqual([false, true, false]);
    expect(result.components.map((c) => c.label)).toEqual([null, null, null]);
    expect(result.components[2]).toMatchObject({ mgPerMl: 1.25, mcgPerUnit: 12.5 });
  });

  /*
   * Example B3: four peptides, dose entered in mg, anchor the last one.
   * 1 mg, 2 mg, 3 mg, 4 mg in 1 mL water. Anchor D (4 mg), dose 0.2 mg, U-50.
   *   D is 4,000 mcg/mL → 40 mcg per unit; 200 ÷ 40 = 5 units = 0.05 mL
   *   A: 5 × 10 = 50 mcg; B: 5 × 20 = 100 mcg; C: 5 × 30 = 150 mcg; D: 200 mcg
   *   doses per vial = 4,000 ÷ 200 = 20
   */
  it("B3. four peptides, anchor last, dose in mg on a U-50", () => {
    const result = blend({
      peptides: [
        { vialMg: 1 },
        { vialMg: 2 },
        { vialMg: 3 },
        { vialMg: 4 },
      ],
      waterMl: 1,
      anchorIndex: 3,
      dose: { value: 0.2, unit: "mg" },
      syringe: "U-50",
    });
    expect(result.unitsToDraw).toBe(5);
    expect(result.mlToDraw).toBe(0.05);
    expect(result.dosesPerVial).toBe(20);
    expect(result.components.map((c) => c.deliveredMcg)).toEqual([
      50, 100, 150, 200,
    ]);
    expect(result.components.map((c) => c.deliveredMg)).toEqual([
      0.05, 0.1, 0.15, 0.2,
    ]);
  });

  /*
   * Example B4: unequal vials, so the other peptide's share is not a round number.
   * A 5 mg, B 3 mg in 1.5 mL. Anchor A, dose 300 mcg, U-100.
   *   A: 5,000 ÷ 1.5 = 3,333.33 mcg/mL → 33.33 mcg per unit → 300 ÷ 33.33 = 9 units
   *   B delivered = 300 × 3 ÷ 5 = 180 mcg
   */
  it("B4. a co-delivered amount that follows the vial ratio", () => {
    const result = blend({
      peptides: [{ vialMg: 5 }, { vialMg: 3 }],
      waterMl: 1.5,
      dose: { value: 300, unit: "mcg" },
    });
    expect(result.unitsToDraw).toBe(9);
    expect(result.components[1].deliveredMcg).toBe(180);
    expect(result.components[1].ratioToAnchor).toBe(0.6);
    expect(result.components[0].mcgPerUnit).toBe(33.3333);
  });
});

describe("blend mode: warnings", () => {
  it("warns when the anchor draw is under 2 units", () => {
    // A 10 mg in 1 mL = 100 mcg/unit; 100 mcg dose = 1 unit.
    const result = blend({
      peptides: [{ vialMg: 10 }, { vialMg: 10 }],
      waterMl: 1,
      dose: { value: 100, unit: "mcg" },
    });
    expect(result.warnings.map((w) => w.code)).toEqual(["low-volume"]);
  });

  it("warns on over-capacity draws and splits them", () => {
    // 5 mg in 1 mL = 50 mcg/unit; 2.5 mg dose = 50 units on a U-30.
    const result = blend({
      peptides: [{ vialMg: 5 }, { vialMg: 5 }],
      waterMl: 1,
      dose: { value: 2.5, unit: "mg" },
      syringe: "U-30",
    });
    expect(result.splitDraws).toEqual({ count: 2, unitsPerDraw: 25 });
    expect(result.warnings.map((w) => w.code)).toEqual(["over-capacity"]);
  });

  it("warns on non-integer draws", () => {
    // 3 mg in 1 mL = 30 mcg/unit; 100 mcg = 3.33 units.
    const result = blend({
      peptides: [{ vialMg: 3 }, { vialMg: 6 }],
      waterMl: 1,
      dose: { value: 100, unit: "mcg" },
    });
    expect(result.roundedOptions?.half.units).toBe(3.5);
    expect(result.warnings.map((w) => w.code)).toEqual(["non-integer-units"]);
  });

  it("warns when the anchor dose is bigger than the vial", () => {
    const result = blend({ dose: { value: 6, unit: "mg" } });
    expect(result.dosesPerVial).toBe(0);
    expect(result.warnings.map((w) => w.code)).toContain("dose-exceeds-vial");
  });
});

describe("blend mode: IU anchor", () => {
  it("converts an IU anchor dose with a substance factor", () => {
    // 1 IU of HGH = 333.333 mcg. Anchor 5 mg in 2 mL → 25 mcg/unit → 13.33 units.
    const result = blend({
      dose: { value: 1, unit: "iu" },
      substance: "hgh",
    });
    expect(result.anchorDoseMcg).toBe(333.333);
    expect(result.unitsToDraw).toBe(13.33);
  });

  it("refuses an IU anchor dose with no usable factor", () => {
    expect(codeOf(() => blend({ dose: { value: 1, unit: "iu" } }))).toBe(
      "iu-not-convertible:substance",
    );
  });
});

describe("blend mode: bad input", () => {
  it("needs 2 to 4 peptides", () => {
    expect(codeOf(() => blend({ peptides: [{ vialMg: 5 }] }))).toBe(
      "invalid-count:peptides",
    );
    expect(codeOf(() => blend({ peptides: [] }))).toBe("invalid-count:peptides");
    expect(
      codeOf(() =>
        blend({ peptides: Array.from({ length: 5 }, () => ({ vialMg: 5 })) }),
      ),
    ).toBe("invalid-count:peptides");
  });

  it("rejects bad vial sizes, water, anchors, doses, syringes and substances", () => {
    expect(
      codeOf(() => blend({ peptides: [{ vialMg: 5 }, { vialMg: 0 }] })),
    ).toBe("zero:vial");
    expect(
      codeOf(() => blend({ peptides: [{ vialMg: -1 }, { vialMg: 5 }] })),
    ).toBe("negative:vial");
    expect(
      codeOf(() => blend({ peptides: [{ vialMg: 5 }, { vialMg: Number.NaN }] })),
    ).toBe("not-a-number:vial");
    expect(codeOf(() => blend({ waterMl: 0 }))).toBe("zero:water");
    expect(codeOf(() => blend({ anchorIndex: 2 }))).toBe("invalid-option:anchor");
    expect(codeOf(() => blend({ anchorIndex: -1 }))).toBe("invalid-option:anchor");
    expect(codeOf(() => blend({ anchorIndex: 0.5 }))).toBe("invalid-option:anchor");
    expect(codeOf(() => blend({ dose: { value: 0, unit: "mcg" } }))).toBe(
      "zero:dose",
    );
    expect(codeOf(() => blend({ syringe: "U-1" as "U-100" }))).toBe(
      "invalid-option:syringe",
    );
    expect(codeOf(() => blend({ dosesPerWeek: -1 }))).toBe(
      "negative:dosesPerWeek",
    );
    expect(codeOf(() => blend({ substance: "x" as "hgh" }))).toBe(
      "invalid-option:substance",
    );
  });
});
