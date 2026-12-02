import {
  computeDraw,
  type CalcWarning,
  type DrawResult,
  UNITS_PER_ML,
} from "./draw";
import { roundSig, roundTo, floorTo } from "./rounding";
import { SYRINGE_SPECS, type SyringeType } from "./syringe";
import {
  AMOUNT_LIMITS,
  AMOUNT_UNITS,
  AMOUNT_UNIT_LABELS,
  VIAL_LIMITS,
  VIAL_UNITS,
  CONCENTRATION_LIMITS,
  IU_SUBSTANCE_IDS,
  resolveBasis,
  type Amount,
  type AmountUnit,
  type Basis,
  type IuSubstanceId,
  type VialUnit,
} from "./units";
import {
  LIMITS,
  requireOption,
  requirePositive,
} from "./validation";

/**
 * Reconstitution and dose-to-units.
 *
 * Maths only: "if the vial is X and the dose is Y, draw Z units". Nothing here
 * recommends a dose, a frequency or a product.
 */

export const SYRINGE_TYPES = Object.keys(SYRINGE_SPECS) as SyringeType[];

/** Digits kept on concentrations. */
const CONCENTRATION_DIGITS = 6;
const MCG_PER_MG = 1000;

export interface FrequencyPreset {
  id: string;
  label: string;
  dosesPerWeek: number;
}

/** Common schedules as doses per week. Free entry is allowed too. */
export const FREQUENCY_PRESETS: readonly FrequencyPreset[] = [
  { id: "twice-daily", label: "Twice a day", dosesPerWeek: 14 },
  { id: "daily", label: "Once a day", dosesPerWeek: 7 },
  { id: "five-weekly", label: "Five days a week", dosesPerWeek: 5 },
  { id: "every-other-day", label: "Every other day", dosesPerWeek: 3.5 },
  { id: "three-weekly", label: "Three times a week", dosesPerWeek: 3 },
  { id: "twice-weekly", label: "Twice a week", dosesPerWeek: 2 },
  { id: "weekly", label: "Once a week", dosesPerWeek: 1 },
  { id: "fortnightly", label: "Every two weeks", dosesPerWeek: 0.5 },
];

export interface ConcentrationSummary {
  /** Mass basis only. */
  mgPerMl: number | null;
  mcgPerMl: number | null;
  /** mcg in one syringe unit (0.01 mL). */
  mcgPerUnit: number | null;
  /** IU basis only. */
  iuPerMl: number | null;
  iuPerUnit: number | null;
}

/** Builds the concentration figures from a per-mL value in mcg or IU. */
export function summariseConcentration(
  perMl: number,
  basis: Basis,
): ConcentrationSummary {
  if (basis === "iu") {
    return {
      mgPerMl: null,
      mcgPerMl: null,
      mcgPerUnit: null,
      iuPerMl: roundSig(perMl, CONCENTRATION_DIGITS),
      iuPerUnit: roundSig(perMl / UNITS_PER_ML, CONCENTRATION_DIGITS),
    };
  }
  return {
    mgPerMl: roundSig(perMl / MCG_PER_MG, CONCENTRATION_DIGITS),
    mcgPerMl: roundSig(perMl, CONCENTRATION_DIGITS),
    mcgPerUnit: roundSig(perMl / UNITS_PER_ML, CONCENTRATION_DIGITS),
    iuPerMl: null,
    iuPerUnit: null,
  };
}

/** Validates an optional doses-per-week figure. */
export function validateDosesPerWeek(value: unknown): number | null {
  if (value === undefined) return null;
  return requirePositive(
    value,
    "dosesPerWeek",
    LIMITS.dosesPerWeek,
    "doses per week",
  );
}

/**
 * Days a vial covers: whole doses × the gap between doses. A weekly vial with
 * 4 doses covers 28 days (the last dose falls on day 22).
 */
export function daysForDoses(doses: number, dosesPerWeek: number): number {
  return roundTo((doses * 7) / dosesPerWeek, 1);
}

export function validateSyringe(value: unknown): SyringeType {
  return requireOption(value, SYRINGE_TYPES, "syringe");
}

/** Validates a dose and its unit. */
export function validateDose(amount: Amount): {
  value: number;
  unit: AmountUnit;
} {
  const unit = requireOption(amount.unit, AMOUNT_UNITS, "doseUnit");
  const value = requirePositive(
    amount.value,
    "dose",
    AMOUNT_LIMITS[unit],
    AMOUNT_UNIT_LABELS[unit],
  );
  return { value, unit };
}

export function validateSubstance(value: unknown): IuSubstanceId | undefined {
  if (value === undefined) return undefined;
  return requireOption(value, IU_SUBSTANCE_IDS, "substance");
}

export interface ReconstitutionInput {
  /** What is in the vial: mg of peptide, or IU for products labelled in IU. */
  vial: { value: number; unit: VialUnit };
  /** Water added, in mL. */
  waterMl: number;
  dose: Amount;
  syringe: SyringeType;
  /** Leave out to skip the days-per-vial figure. */
  dosesPerWeek?: number;
  /** Needed only to convert an IU dose into a mass vial (or the reverse). */
  substance?: IuSubstanceId;
}

export interface ReconstitutionResult extends DrawResult {
  concentration: ConcentrationSummary;
  /** The dose in mcg (mass basis) or IU (iu basis). */
  dose: number;
  dosesPerVial: number;
  /** Null when no `dosesPerWeek` was given. */
  daysPerVial: number | null;
}

export function calculateReconstitution(
  input: ReconstitutionInput,
): ReconstitutionResult {
  const vialUnit = requireOption(input.vial.unit, VIAL_UNITS, "vialUnit");
  const vialValue = requirePositive(
    input.vial.value,
    "vial",
    VIAL_LIMITS[vialUnit],
    AMOUNT_UNIT_LABELS[vialUnit],
  );
  const waterMl = requirePositive(
    input.waterMl,
    "water",
    LIMITS.waterMl,
    "mL",
  );
  const dose = validateDose(input.dose);
  const syringe = validateSyringe(input.syringe);
  const dosesPerWeek = validateDosesPerWeek(input.dosesPerWeek);
  const substance = validateSubstance(input.substance);

  const {
    basis,
    values: [vialBase, doseBase],
  } = resolveBasis([{ value: vialValue, unit: vialUnit }, dose], substance);

  const concentrationPerMl = vialBase / waterMl;
  const draw = computeDraw({
    dose: doseBase,
    concentrationPerMl,
    basis,
    syringe,
  });

  const dosesPerVial = floorTo(vialBase / doseBase);
  const warnings: CalcWarning[] = [...draw.warnings];
  if (dosesPerVial === 0) {
    warnings.push({
      code: "dose-exceeds-vial",
      message:
        "This dose is larger than the whole vial, so the vial holds less than one dose.",
    });
  }

  return {
    ...draw,
    warnings,
    concentration: summariseConcentration(concentrationPerMl, basis),
    dose: roundSig(doseBase, CONCENTRATION_DIGITS),
    dosesPerVial,
    daysPerVial:
      dosesPerWeek === null ? null : daysForDoses(dosesPerVial, dosesPerWeek),
  };
}

export interface DoseToUnitsInput {
  dose: Amount;
  /** Strength of the solution per mL, in mcg, mg or IU. */
  concentration: Amount;
  syringe: SyringeType;
  substance?: IuSubstanceId;
}

export interface DoseToUnitsResult extends DrawResult {
  concentration: ConcentrationSummary;
  /** The dose in mcg (mass basis) or IU (iu basis). */
  dose: number;
}

export function calculateDoseToUnits(
  input: DoseToUnitsInput,
): DoseToUnitsResult {
  const dose = validateDose(input.dose);
  const concUnit = requireOption(
    input.concentration.unit,
    AMOUNT_UNITS,
    "concentrationUnit",
  );
  const concValue = requirePositive(
    input.concentration.value,
    "concentration",
    CONCENTRATION_LIMITS[concUnit],
    `${AMOUNT_UNIT_LABELS[concUnit]}/mL`,
  );
  const syringe = validateSyringe(input.syringe);
  const substance = validateSubstance(input.substance);

  const {
    basis,
    values: [doseBase, concentrationPerMl],
  } = resolveBasis([dose, { value: concValue, unit: concUnit }], substance);

  const draw = computeDraw({
    dose: doseBase,
    concentrationPerMl,
    basis,
    syringe,
  });
  return {
    ...draw,
    concentration: summariseConcentration(concentrationPerMl, basis),
    dose: roundSig(doseBase, CONCENTRATION_DIGITS),
  };
}
