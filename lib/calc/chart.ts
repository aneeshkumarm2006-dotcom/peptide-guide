import { CalcInputError } from "./errors";
import { MIN_MEASURABLE_UNITS } from "./draw";
import { calculateReconstitution } from "./reconstitution";
import { SYRINGE_SPECS, type SyringeType } from "./syringe";

/**
 * Reconstitution chart: syringe units for a fixed set of doses, across common
 * vial sizes and water volumes. It calls `calculateReconstitution` for every
 * cell, so the chart and the calculator can never disagree.
 *
 * The doses are a grid of round numbers to read across. They are not
 * recommendations.
 */

/** Vial sizes (mg) shown by default. */
export const CHART_VIAL_SIZES_MG: readonly number[] = [2, 5, 10];

/** Water volumes (mL) shown by default. */
export const CHART_WATER_ML: readonly number[] = [1, 2, 3];

/** Doses (mcg) shown by default: round numbers from 100 mcg to 2.5 mg. */
export const CHART_DOSES_MCG: readonly number[] = [
  100, 200, 250, 300, 500, 750, 1000, 2500,
];

const MAX_CHART_AXIS = 12;

export type ChartCellFlag = "ok" | "low" | "over";

export interface ChartCell {
  units: number;
  /** "low" is under 2 units. "over" is more than the syringe holds. */
  flag: ChartCellFlag;
}

export interface ChartColumn {
  waterMl: number;
  mcgPerMl: number;
  mcgPerUnit: number;
}

export interface ChartRow {
  doseMcg: number;
  /** One cell per column, in column order. */
  cells: ChartCell[];
}

export interface ChartTable {
  vialMg: number;
  columns: ChartColumn[];
  rows: ChartRow[];
}

export interface ChartInput {
  vialSizesMg?: readonly number[];
  waterMl?: readonly number[];
  dosesMcg?: readonly number[];
  syringe?: SyringeType;
}

export interface ReconstitutionChart {
  syringe: SyringeType;
  capacityUnits: number;
  minMeasurableUnits: number;
  tables: ChartTable[];
}

function requireAxis(
  values: readonly number[],
  field: "vials" | "waters" | "doses",
): readonly number[] {
  if (values.length === 0 || values.length > MAX_CHART_AXIS) {
    throw new CalcInputError(
      "invalid-count",
      field,
      `Give between 1 and ${MAX_CHART_AXIS} values.`,
    );
  }
  return values;
}

export function buildReconstitutionChart(
  input: ChartInput = {},
): ReconstitutionChart {
  const vialSizes = requireAxis(input.vialSizesMg ?? CHART_VIAL_SIZES_MG, "vials");
  const waters = requireAxis(input.waterMl ?? CHART_WATER_ML, "waters");
  const doses = requireAxis(input.dosesMcg ?? CHART_DOSES_MCG, "doses");
  const syringe = input.syringe ?? "U-100";
  const capacityUnits = SYRINGE_SPECS[syringe].capacityUnits;

  const tables = vialSizes.map((vialMg): ChartTable => {
    const columns = waters.map((waterMl): ChartColumn => {
      const { concentration } = calculateReconstitution({
        vial: { value: vialMg, unit: "mg" },
        waterMl,
        dose: { value: doses[0] as number, unit: "mcg" },
        syringe,
      });
      return {
        waterMl,
        mcgPerMl: concentration.mcgPerMl as number,
        mcgPerUnit: concentration.mcgPerUnit as number,
      };
    });

    const rows = doses.map((doseMcg): ChartRow => {
      const cells = waters.map((waterMl): ChartCell => {
        const result = calculateReconstitution({
          vial: { value: vialMg, unit: "mg" },
          waterMl,
          dose: { value: doseMcg, unit: "mcg" },
          syringe,
        });
        let flag: ChartCellFlag = "ok";
        if (result.unitsExact > capacityUnits) {
          flag = "over";
        } else if (result.unitsExact < MIN_MEASURABLE_UNITS) {
          flag = "low";
        }
        return { units: result.unitsToDraw, flag };
      });
      return { doseMcg, cells };
    });

    return { vialMg, columns, rows };
  });

  return {
    syringe,
    capacityUnits,
    minMeasurableUnits: MIN_MEASURABLE_UNITS,
    tables,
  };
}
