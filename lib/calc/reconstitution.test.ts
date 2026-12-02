import { describe, expect, it } from "vitest";
import { CalcInputError, attempt } from "./errors";
import {
  FREQUENCY_PRESETS,
  SYRINGE_TYPES,
  calculateDoseToUnits,
  calculateReconstitution,
  daysForDoses,
  summariseConcentration,
  type DoseToUnitsInput,
  type ReconstitutionInput,
} from "./reconstitution";

function recon(overrides: Partial<ReconstitutionInput> = {}) {
  return calculateReconstitution({
    vial: { value: 5, unit: "mg" },
    waterMl: 2,
    dose: { value: 250, unit: "mcg" },
    syringe: "U-100",
    ...overrides,
  });
}

function toUnits(overrides: Partial<DoseToUnitsInput> = {}) {
  return calculateDoseToUnits({
    dose: { value: 250, unit: "mcg" },
    concentration: { value: 2.5, unit: "mg" },
    syringe: "U-100",
    ...overrides,
  });
}

const codes = (result: { warnings: { code: string }[] }) =>
  result.warnings.map((warning) => warning.code);

describe("reconstitution: hand-worked examples", () => {
  /*
   * Example 1 (the PRD case).
   * 5 mg vial + 2 mL water, 250 mcg dose, U-100.
   *   concentration = 5 mg ÷ 2 mL = 2.5 mg/mL = 2,500 mcg/mL
   *   one unit = 0.01 mL, so 2,500 ÷ 100 = 25 mcg per unit
   *   units to draw = 250 ÷ 25 = 10 units = 0.1 mL
   *   doses per vial = 5,000 mcg ÷ 250 mcg = 20
   */
  it("1. 5 mg + 2 mL, 250 mcg on U-100 = 10 units", () => {
    expect(recon()).toMatchObject({
      concentration: {
        mgPerMl: 2.5,
        mcgPerMl: 2500,
        mcgPerUnit: 25,
        iuPerMl: null,
        iuPerUnit: null,
      },
      unitsToDraw: 10,
      mlToDraw: 0.1,
      dosesPerVial: 20,
      daysPerVial: null,
      warnings: [],
      dose: 250,
      basis: "mass",
    });
  });

  /*
   * Example 2: same vial, dosed once a day.
   * 20 doses × 1 day each = 20 days. Once a week: 20 doses × 7 days = 140 days.
   * Every other day is 3.5 doses a week: 20 × 7 ÷ 3.5 = 40 days.
   */
  it("2. days per vial follows the dosing frequency", () => {
    expect(recon({ dosesPerWeek: 7 }).daysPerVial).toBe(20);
    expect(recon({ dosesPerWeek: 1 }).daysPerVial).toBe(140);
    expect(recon({ dosesPerWeek: 3.5 }).daysPerVial).toBe(40);
  });

  /*
   * Example 3: dose entered in mg.
   * 5 mg vial + 2.5 mL water, 0.5 mg dose, U-50.
   *   concentration = 5 ÷ 2.5 = 2 mg/mL = 2,000 mcg/mL → 20 mcg per unit
   *   dose = 0.5 mg = 500 mcg → 500 ÷ 20 = 25 units = 0.25 mL (U-50 holds 50)
   *   doses per vial = 5,000 ÷ 500 = 10; at 5 doses a week that is 14 days
   */
  it("3. a dose in mg on a U-50 syringe", () => {
    const result = recon({
      waterMl: 2.5,
      dose: { value: 0.5, unit: "mg" },
      syringe: "U-50",
      dosesPerWeek: 5,
    });
    expect(result).toMatchObject({
      unitsToDraw: 25,
      mlToDraw: 0.25,
      dosesPerVial: 10,
      daysPerVial: 14,
      dose: 500,
      warnings: [],
    });
    expect(result.concentration).toMatchObject({ mgPerMl: 2, mcgPerUnit: 20 });
  });

  /*
   * Example 4: a draw that is too small.
   * 10 mg vial + 1 mL water, 100 mcg dose, U-100.
   *   10,000 mcg/mL → 100 mcg per unit → 100 ÷ 100 = 1 unit (under 2: warn)
   *   doses per vial = 10,000 ÷ 100 = 100
   */
  it("4. warns when the draw is under 2 units", () => {
    const result = recon({
      vial: { value: 10, unit: "mg" },
      waterMl: 1,
      dose: { value: 100, unit: "mcg" },
    });
    expect(result).toMatchObject({
      unitsToDraw: 1,
      mlToDraw: 0.01,
      dosesPerVial: 100,
    });
    expect(codes(result)).toEqual(["low-volume"]);
  });

  /*
   * Example 5: a draw bigger than the syringe.
   * 5 mg vial + 1 mL water, 2.5 mg dose, U-30.
   *   5,000 mcg/mL → 50 mcg per unit → 2,500 ÷ 50 = 50 units (U-30 holds 30)
   *   ceil(50 ÷ 30) = 2 draws of 25 units; doses per vial = 5,000 ÷ 2,500 = 2
   */
  it("5. over the syringe's capacity: split into 2 draws", () => {
    const result = recon({
      waterMl: 1,
      dose: { value: 2.5, unit: "mg" },
      syringe: "U-30",
    });
    expect(result.unitsToDraw).toBe(50);
    expect(result.splitDraws).toEqual({ count: 2, unitsPerDraw: 25 });
    expect(result.dosesPerVial).toBe(2);
    expect(codes(result)).toEqual(["over-capacity"]);
  });

  /*
   * Example 6: a draw between syringe marks.
   * 3 mg vial + 1 mL water, 100 mcg dose, U-100.
   *   3,000 mcg/mL → 30 mcg per unit → 100 ÷ 30 = 3.333 units
   *   3.5 units delivers 105 mcg (+5%); 3 units delivers 90 mcg (-10%)
   *   doses per vial = 3,000 ÷ 100 = 30
   */
  it("6. warns on a non-integer draw and offers nearest half and whole units", () => {
    const result = recon({
      vial: { value: 3, unit: "mg" },
      waterMl: 1,
      dose: { value: 100, unit: "mcg" },
    });
    expect(result.unitsToDraw).toBe(3.333);
    expect(result.dosesPerVial).toBe(30);
    expect(result.roundedOptions).toEqual({
      half: { units: 3.5, delivered: 105, percentDifference: 5 },
      whole: { units: 3, delivered: 90, percentDifference: -10 },
    });
    expect(codes(result)).toEqual(["non-integer-units"]);
  });

  /*
   * Example 7: a dose larger than the vial, with every warning at once.
   * 30 mg vial + 1 mL water, 35 mg dose, U-100.
   *   30,000 mcg/mL → 300 mcg per unit → 35,000 ÷ 300 = 116.67 units
   *   over U-100's 100 units: 2 draws of 58.33 units
   *   doses per vial = floor(30,000 ÷ 35,000) = 0
   */
  it("7. a dose bigger than the vial warns on all three counts", () => {
    const result = recon({
      vial: { value: 30, unit: "mg" },
      waterMl: 1,
      dose: { value: 35, unit: "mg" },
      dosesPerWeek: 7,
    });
    expect(result.dosesPerVial).toBe(0);
    expect(result.daysPerVial).toBe(0);
    expect(result.splitDraws).toEqual({ count: 2, unitsPerDraw: 58.33 });
    expect(codes(result)).toEqual([
      "over-capacity",
      "non-integer-units",
      "dose-exceeds-vial",
    ]);
  });

  /*
   * Example 8: a dose in IU for growth hormone (1 mg = 3 IU).
   * 5 mg vial + 2 mL water, 1 IU dose, U-100.
   *   1 IU = 1/3 mg = 333.333 mcg
   *   2,500 mcg/mL → 25 mcg per unit → 333.333 ÷ 25 = 13.333 units
   *   doses per vial = 5,000 ÷ 333.333 = 15 (the vial holds 15 IU)
   */
  it("8. an IU dose for HGH converts through the 3 IU per mg factor", () => {
    const result = recon({
      dose: { value: 1, unit: "iu" },
      substance: "hgh",
    });
    expect(result.dose).toBe(333.333);
    expect(result.unitsToDraw).toBe(13.33);
    expect(result.dosesPerVial).toBe(15);
  });

  /*
   * Example 9: hCG, labelled in IU, stays in IU (no mass conversion exists).
   * 5,000 IU vial + 5 mL water, 250 IU dose, U-100.
   *   5,000 ÷ 5 = 1,000 IU/mL → 10 IU per unit
   *   250 ÷ 10 = 25 units = 0.25 mL; doses per vial = 5,000 ÷ 250 = 20
   */
  it("9. an hCG vial in IU works without any mass factor", () => {
    const result = recon({
      vial: { value: 5000, unit: "iu" },
      waterMl: 5,
      dose: { value: 250, unit: "iu" },
      substance: "hcg",
    });
    expect(result).toMatchObject({
      basis: "iu",
      unitsToDraw: 25,
      mlToDraw: 0.25,
      dosesPerVial: 20,
      dose: 250,
      concentration: {
        iuPerMl: 1000,
        iuPerUnit: 10,
        mgPerMl: null,
        mcgPerMl: null,
        mcgPerUnit: null,
      },
    });
    expect(codes(result)).toEqual([]);
  });

  /*
   * Example 10: three doses a week, vial in a fraction of a day.
   * 2 mg vial + 2 mL water, 200 mcg dose: 1,000 mcg/mL → 10 mcg per unit → 20 units.
   * doses per vial = 2,000 ÷ 200 = 10; at 3 a week: 10 × 7 ÷ 3 = 23.33 → 23.3 days.
   */
  it("10. days per vial is rounded to one decimal", () => {
    const result = recon({
      vial: { value: 2, unit: "mg" },
      dose: { value: 200, unit: "mcg" },
      dosesPerWeek: 3,
    });
    expect(result.unitsToDraw).toBe(20);
    expect(result.dosesPerVial).toBe(10);
    expect(result.daysPerVial).toBe(23.3);
  });

  /*
   * Example 11: doses per vial is floored, never rounded up.
   * 5 mg vial, 300 mcg dose: 5,000 ÷ 300 = 16.67 → 16 full doses.
   */
  it("11. doses per vial are whole doses only", () => {
    expect(recon({ dose: { value: 300, unit: "mcg" } }).dosesPerVial).toBe(16);
  });

  /*
   * Example 12: a vial that holds exactly N doses must not lose one to float noise.
   * 5.7 mg vial, 0.19 mg dose: 5,700 ÷ 190 = 30 exactly.
   */
  it("12. an exact fit counts every dose", () => {
    const result = recon({
      vial: { value: 5.7, unit: "mg" },
      dose: { value: 0.19, unit: "mg" },
    });
    expect(result.dosesPerVial).toBe(30);
  });
});

describe("reconstitution: every syringe", () => {
  // 1 unit is 0.01 mL on all three, so the draw is the same; only the capacity differs.
  it("gives the same draw on U-100, U-50 and U-30", () => {
    for (const syringe of SYRINGE_TYPES) {
      const result = recon({ syringe });
      expect(result.unitsToDraw).toBe(10);
      expect(result.mlToDraw).toBe(0.1);
      expect(result.syringe).toBe(syringe);
    }
  });

  it("flags 40 units as too much for a U-30 only", () => {
    // 5 mg in 2 mL, 1,000 mcg dose: 1,000 ÷ 25 = 40 units.
    const dose = { value: 1000, unit: "mcg" as const };
    expect(codes(recon({ dose, syringe: "U-100" }))).toEqual([]);
    expect(codes(recon({ dose, syringe: "U-50" }))).toEqual([]);
    expect(codes(recon({ dose, syringe: "U-30" }))).toEqual(["over-capacity"]);
  });
});

describe("reconstitution: no floating-point noise", () => {
  function numbersIn(value: unknown): number[] {
    if (typeof value === "number") return [value];
    if (Array.isArray(value)) return value.flatMap(numbersIn);
    if (value && typeof value === "object") {
      return Object.values(value).flatMap(numbersIn);
    }
    return [];
  }

  it("keeps every output number to at most 10 significant digits", () => {
    const vials = [0.3, 1.1, 2.5, 5, 7.7, 10, 15.3, 30];
    const waters = [0.3, 1, 1.5, 2, 2.7, 3, 5];
    const doses = [0.1, 0.25, 0.3, 0.7, 2.5, 100, 250, 333.3];
    let checked = 0;
    for (const vial of vials) {
      for (const waterMl of waters) {
        for (const dose of doses) {
          const result = attempt(() =>
            recon({
              vial: { value: vial, unit: "mg" },
              waterMl,
              dose: { value: dose, unit: "mcg" },
              dosesPerWeek: 3,
            }),
          );
          if (!result.ok) continue;
          for (const number of numbersIn(result.value)) {
            expect(Number(number.toPrecision(10))).toBe(number);
          }
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(300);
  });
});

describe("reconstitution: bad input", () => {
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

  it("rejects zero, negative, NaN and absurd values per field", () => {
    expect(codeOf(() => recon({ vial: { value: 0, unit: "mg" } }))).toBe("zero:vial");
    expect(codeOf(() => recon({ vial: { value: -5, unit: "mg" } }))).toBe(
      "negative:vial",
    );
    expect(codeOf(() => recon({ vial: { value: 5000, unit: "mg" } }))).toBe(
      "too-large:vial",
    );
    expect(codeOf(() => recon({ waterMl: 0 }))).toBe("zero:water");
    expect(codeOf(() => recon({ waterMl: Number.NaN }))).toBe("not-a-number:water");
    expect(codeOf(() => recon({ waterMl: 500 }))).toBe("too-large:water");
    expect(codeOf(() => recon({ dose: { value: -1, unit: "mcg" } }))).toBe(
      "negative:dose",
    );
    expect(codeOf(() => recon({ dose: { value: 5e9, unit: "mcg" } }))).toBe(
      "too-large:dose",
    );
    expect(codeOf(() => recon({ dose: { value: 0.0000001, unit: "mg" } }))).toBe(
      "too-small:dose",
    );
    expect(codeOf(() => recon({ dosesPerWeek: 0 }))).toBe("zero:dosesPerWeek");
    expect(codeOf(() => recon({ dosesPerWeek: 500 }))).toBe(
      "too-large:dosesPerWeek",
    );
  });

  it("rejects unknown units, syringes and substances", () => {
    expect(
      codeOf(() => recon({ vial: { value: 5, unit: "mcg" as "mg" } })),
    ).toBe("invalid-option:vialUnit");
    expect(codeOf(() => recon({ dose: { value: 5, unit: "g" as "mg" } }))).toBe(
      "invalid-option:doseUnit",
    );
    expect(codeOf(() => recon({ syringe: "U-40" as "U-100" }))).toBe(
      "invalid-option:syringe",
    );
    expect(codeOf(() => recon({ substance: "bpc" as "hgh" }))).toBe(
      "invalid-option:substance",
    );
  });

  it("explains why an IU dose can't be used against a mass vial", () => {
    const iuDose = { value: 1, unit: "iu" as const };
    expect(codeOf(() => recon({ dose: iuDose }))).toBe(
      "iu-not-convertible:substance",
    );
    expect(codeOf(() => recon({ dose: iuDose, substance: "hcg" }))).toBe(
      "iu-not-convertible:substance",
    );
    // An IU vial with a mass dose has the same problem.
    expect(
      codeOf(() =>
        recon({ vial: { value: 5000, unit: "iu" }, substance: "hcg" }),
      ),
    ).toBe("iu-not-convertible:substance");
  });
});

describe("daysForDoses and presets", () => {
  it("covers 7 ÷ doses-per-week days per dose", () => {
    expect(daysForDoses(4, 1)).toBe(28);
    expect(daysForDoses(10, 3)).toBe(23.3);
    expect(daysForDoses(0, 7)).toBe(0);
  });

  it("has presets with distinct ids and sane doses per week", () => {
    const ids = FREQUENCY_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of FREQUENCY_PRESETS) {
      expect(preset.dosesPerWeek).toBeGreaterThanOrEqual(0.1);
      expect(preset.dosesPerWeek).toBeLessThanOrEqual(70);
    }
  });
});

describe("summariseConcentration", () => {
  it("splits mass and IU figures", () => {
    expect(summariseConcentration(2500, "mass")).toEqual({
      mgPerMl: 2.5,
      mcgPerMl: 2500,
      mcgPerUnit: 25,
      iuPerMl: null,
      iuPerUnit: null,
    });
    expect(summariseConcentration(1000, "iu")).toEqual({
      mgPerMl: null,
      mcgPerMl: null,
      mcgPerUnit: null,
      iuPerMl: 1000,
      iuPerUnit: 10,
    });
  });
});

describe("dose-to-units", () => {
  /*
   * Example 13: 0.25 mg dose, 2.5 mg/mL solution, U-100.
   *   0.25 mg = 250 mcg; 2.5 mg/mL = 2,500 mcg/mL = 25 mcg per unit
   *   250 ÷ 25 = 10 units = 0.1 mL
   */
  it("13. 0.25 mg from a 2.5 mg/mL solution = 10 units", () => {
    expect(toUnits({ dose: { value: 0.25, unit: "mg" } })).toMatchObject({
      unitsToDraw: 10,
      mlToDraw: 0.1,
      dose: 250,
      concentration: { mgPerMl: 2.5, mcgPerMl: 2500, mcgPerUnit: 25 },
      warnings: [],
    });
  });

  /*
   * Example 14: 200 mcg dose from a 5 mg/mL solution.
   *   5 mg/mL = 5,000 mcg/mL; 200 ÷ 5,000 = 0.04 mL = 4 units
   */
  it("14. 200 mcg from a 5 mg/mL solution = 4 units (0.04 mL)", () => {
    const result = toUnits({
      dose: { value: 200, unit: "mcg" },
      concentration: { value: 5, unit: "mg" },
    });
    expect(result.unitsToDraw).toBe(4);
    expect(result.mlToDraw).toBe(0.04);
  });

  it("accepts the concentration in mcg/mL", () => {
    expect(
      toUnits({ concentration: { value: 2500, unit: "mcg" } }).unitsToDraw,
    ).toBe(10);
  });

  it("warns under 2 units, over capacity, and on non-integer draws", () => {
    expect(
      codes(
        toUnits({
          dose: { value: 100, unit: "mcg" },
          concentration: { value: 10, unit: "mg" },
        }),
      ),
    ).toEqual(["low-volume"]);
    const over = toUnits({
      dose: { value: 2.5, unit: "mg" },
      concentration: { value: 5, unit: "mg" },
      syringe: "U-30",
    });
    expect(over.splitDraws).toEqual({ count: 2, unitsPerDraw: 25 });
    expect(codes(over)).toEqual(["over-capacity"]);
    expect(
      codes(
        toUnits({
          dose: { value: 100, unit: "mcg" },
          concentration: { value: 3, unit: "mg" },
        }),
      ),
    ).toEqual(["non-integer-units"]);
  });

  it("works in IU when both are IU, and with a substance factor when mixed", () => {
    const hcg = toUnits({
      dose: { value: 250, unit: "iu" },
      concentration: { value: 1000, unit: "iu" },
    });
    expect(hcg).toMatchObject({ basis: "iu", unitsToDraw: 25 });
    // 1 IU of HGH = 333.333 mcg; 2,500 mcg/mL → 25 mcg/unit → 13.33 units.
    const hgh = toUnits({
      dose: { value: 1, unit: "iu" },
      substance: "hgh",
    });
    expect(hgh.unitsToDraw).toBe(13.33);
  });

  it("rejects bad input", () => {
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
    expect(codeOf(() => toUnits({ dose: { value: 0, unit: "mcg" } }))).toBe(
      "zero:dose",
    );
    expect(
      codeOf(() => toUnits({ concentration: { value: -2, unit: "mg" } })),
    ).toBe("negative:concentration");
    expect(
      codeOf(() => toUnits({ concentration: { value: 1e9, unit: "mg" } })),
    ).toBe("too-large:concentration");
    expect(
      codeOf(() =>
        toUnits({ concentration: { value: 2, unit: "g" as "mg" } }),
      ),
    ).toBe("invalid-option:concentrationUnit");
    expect(codeOf(() => toUnits({ syringe: "U-1" as "U-100" }))).toBe(
      "invalid-option:syringe",
    );
    expect(
      codeOf(() =>
        toUnits({ dose: { value: 1, unit: "iu" }, substance: "hcg" }),
      ),
    ).toBe("iu-not-convertible:substance");
  });
});
