import { roundSig, roundTo, roundToStep, ceilTo } from "./rounding";
import { SYRINGE_SPECS, type SyringeType } from "./syringe";
import type { Basis } from "./units";

/**
 * Dose-to-units: turns a dose and a concentration into a syringe draw and
 * flags draws that are hard to measure or don't fit the syringe.
 *
 * Every syringe type here is a U-100-scale insulin syringe, so 1 unit is
 * 0.01 mL whatever the barrel size.
 */

/** Below this many units a draw is hard to measure (PRD §8). */
export const MIN_MEASURABLE_UNITS = 2;

export const UNITS_PER_ML = 100;

/** A draw within this distance of a whole number counts as whole. */
const WHOLE_UNIT_TOLERANCE = 0.005;

const UNITS_DIGITS = 4;
const ML_DIGITS = 4;

export type WarningCode =
  | "low-volume"
  | "over-capacity"
  | "non-integer-units"
  | "dose-exceeds-vial";

export interface CalcWarning {
  code: WarningCode;
  message: string;
}

export interface SplitDraws {
  /** How many separate draws the dose needs. */
  count: number;
  unitsPerDraw: number;
}

export interface RoundedDrawOption {
  units: number;
  /** Dose that this many units delivers: mcg for mass, IU for IU. */
  delivered: number;
  /** Difference from the target dose, in percent (positive means more). */
  percentDifference: number;
}

export interface DrawInput {
  /** Target dose in mcg (mass basis) or IU (iu basis). */
  dose: number;
  /** Concentration per mL in the same unit as `dose`. */
  concentrationPerMl: number;
  basis: Basis;
  syringe: SyringeType;
}

export interface DrawResult {
  syringe: SyringeType;
  basis: Basis;
  /** Units to draw before display rounding (6 decimals, noise removed). */
  unitsExact: number;
  /** Units to draw, to 4 significant figures. */
  unitsToDraw: number;
  mlToDraw: number;
  /** Set when the dose is larger than the syringe holds. */
  splitDraws: SplitDraws | null;
  /** Set when the draw isn't a whole number of units. */
  roundedOptions: { half: RoundedDrawOption; whole: RoundedDrawOption } | null;
  warnings: CalcWarning[];
}

function basisLabel(basis: Basis): string {
  return basis === "iu" ? "IU" : "mcg";
}

function show(value: number): string {
  return String(roundTo(value, 2));
}

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${value}%`;
}

function roundedOption(units: number, input: DrawInput): RoundedDrawOption {
  const delivered = roundSig(
    (units * input.concentrationPerMl) / UNITS_PER_ML,
    6,
  );
  return {
    units,
    delivered,
    percentDifference: roundTo(((delivered - input.dose) / input.dose) * 100, 1),
  };
}

/** Units, mL and warnings for one dose. Inputs must already be validated. */
export function computeDraw(input: DrawInput): DrawResult {
  const capacity = SYRINGE_SPECS[input.syringe].capacityUnits;
  const unitsExact = roundTo(
    (input.dose / input.concentrationPerMl) * UNITS_PER_ML,
    6,
  );
  const unitsToDraw = roundSig(unitsExact, UNITS_DIGITS);
  const mlToDraw = roundSig(unitsExact / UNITS_PER_ML, ML_DIGITS);
  const unit = basisLabel(input.basis);
  const warnings: CalcWarning[] = [];

  if (unitsExact < MIN_MEASURABLE_UNITS) {
    warnings.push({
      code: "low-volume",
      message: `${show(unitsExact)} units is hard to measure accurately on a ${input.syringe} syringe (under ${MIN_MEASURABLE_UNITS} units). More water in the vial spreads the same dose over more units.`,
    });
  }

  let splitDraws: SplitDraws | null = null;
  if (unitsExact > capacity) {
    const count = ceilTo(unitsExact / capacity);
    splitDraws = { count, unitsPerDraw: roundTo(unitsExact / count, 2) };
    warnings.push({
      code: "over-capacity",
      message: `${show(unitsExact)} units is more than a ${input.syringe} syringe holds (${capacity} units). Split into ${count} draws of ${show(splitDraws.unitsPerDraw)} units, or use less water in the vial.`,
    });
  }

  let roundedOptions: DrawResult["roundedOptions"] = null;
  if (Math.abs(unitsExact - Math.round(unitsExact)) > WHOLE_UNIT_TOLERANCE) {
    const half = roundedOption(Math.max(0.5, roundToStep(unitsExact, 0.5)), input);
    const whole = roundedOption(Math.max(1, roundTo(unitsExact, 0)), input);
    roundedOptions = { half, whole };
    warnings.push({
      code: "non-integer-units",
      message: `${show(unitsExact)} units falls between syringe marks. Nearest half unit: ${show(half.units)} (${show(half.delivered)} ${unit}, ${signed(half.percentDifference)}). Nearest whole unit: ${show(whole.units)} (${show(whole.delivered)} ${unit}, ${signed(whole.percentDifference)}).`,
    });
  }

  return {
    syringe: input.syringe,
    basis: input.basis,
    unitsExact,
    unitsToDraw,
    mlToDraw,
    splitDraws,
    roundedOptions,
    warnings,
  };
}
