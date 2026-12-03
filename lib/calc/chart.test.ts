import { describe, expect, it } from "vitest";
import {
  CHART_DOSES_MCG,
  CHART_VIAL_SIZES_MG,
  CHART_WATER_ML,
  buildReconstitutionChart,
} from "./chart";
import { CalcInputError } from "./errors";
import { calculateReconstitution } from "./reconstitution";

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

describe("reconstitution chart (hand-worked)", () => {
  /*
   * 5 mg vial + 2 mL water = 2,500 mcg/mL = 25 mcg per unit.
   *   250 mcg → 10 units, 500 mcg → 20 units, 100 mcg → 4 units
   * 2 mg vial + 3 mL water = 666.667 mcg/mL = 6.66667 mcg per unit.
   *   100 mcg → 15 units
   * 10 mg vial + 1 mL water = 10,000 mcg/mL = 100 mcg per unit.
   *   100 mcg → 1 unit (low), 2,500 mcg → 25 units
   * 2 mg vial + 1 mL water = 2,000 mcg/mL = 20 mcg per unit.
   *   2,500 mcg → 125 units (over 100)
   */
  const chart = buildReconstitutionChart();

  it("builds one table per vial size with a column per water volume", () => {
    expect(chart.syringe).toBe("U-100");
    expect(chart.capacityUnits).toBe(100);
    expect(chart.minMeasurableUnits).toBe(2);
    expect(chart.tables.map((table) => table.vialMg)).toEqual([
      ...CHART_VIAL_SIZES_MG,
    ]);
    for (const table of chart.tables) {
      expect(table.columns.map((column) => column.waterMl)).toEqual([
        ...CHART_WATER_ML,
      ]);
      expect(table.rows.map((row) => row.doseMcg)).toEqual([...CHART_DOSES_MCG]);
      for (const row of table.rows) {
        expect(row.cells).toHaveLength(CHART_WATER_ML.length);
      }
    }
  });

  it("matches the hand-worked cells", () => {
    const five = chart.tables.find((table) => table.vialMg === 5)!;
    const twoMl = five.columns.findIndex((column) => column.waterMl === 2);
    expect(five.columns[twoMl]).toEqual({
      waterMl: 2,
      mcgPerMl: 2500,
      mcgPerUnit: 25,
    });
    const cellAt = (table: typeof five, dose: number, column: number) =>
      table.rows.find((row) => row.doseMcg === dose)!.cells[column]!;
    expect(cellAt(five, 250, twoMl)).toEqual({ units: 10, flag: "ok" });
    expect(cellAt(five, 500, twoMl)).toEqual({ units: 20, flag: "ok" });
    expect(cellAt(five, 100, twoMl)).toEqual({ units: 4, flag: "ok" });

    const two = chart.tables.find((table) => table.vialMg === 2)!;
    expect(cellAt(two, 100, 2)).toEqual({ units: 15, flag: "ok" });
    expect(cellAt(two, 2500, 0)).toEqual({ units: 125, flag: "over" });

    const ten = chart.tables.find((table) => table.vialMg === 10)!;
    expect(cellAt(ten, 100, 0)).toEqual({ units: 1, flag: "low" });
    expect(cellAt(ten, 2500, 0)).toEqual({ units: 25, flag: "ok" });
  });

  it("agrees with the calculator for every cell", () => {
    for (const table of chart.tables) {
      for (const row of table.rows) {
        row.cells.forEach((cell, index) => {
          const waterMl = table.columns[index]!.waterMl;
          const result = calculateReconstitution({
            vial: { value: table.vialMg, unit: "mg" },
            waterMl,
            dose: { value: row.doseMcg, unit: "mcg" },
            syringe: "U-100",
          });
          expect(cell.units).toBe(result.unitsToDraw);
        });
      }
    }
  });

  it("uses the chosen syringe capacity for the over flag", () => {
    const small = buildReconstitutionChart({
      vialSizesMg: [5],
      waterMl: [2],
      dosesMcg: [250, 1000, 2000],
      syringe: "U-30",
    });
    expect(small.capacityUnits).toBe(30);
    expect(small.tables[0]!.rows.map((row) => row.cells[0])).toEqual([
      { units: 10, flag: "ok" },
      { units: 40, flag: "over" },
      { units: 80, flag: "over" },
    ]);
  });

  it("rejects an empty or oversized list, and bad numbers", () => {
    expect(codeOf(() => buildReconstitutionChart({ vialSizesMg: [] }))).toBe(
      "invalid-count:vials",
    );
    expect(codeOf(() => buildReconstitutionChart({ waterMl: [] }))).toBe(
      "invalid-count:waters",
    );
    expect(
      codeOf(() =>
        buildReconstitutionChart({
          dosesMcg: Array.from({ length: 13 }, (_, i) => 100 + i),
        }),
      ),
    ).toBe("invalid-count:doses");
    expect(codeOf(() => buildReconstitutionChart({ waterMl: [0] }))).toBe(
      "zero:water",
    );
  });
});
