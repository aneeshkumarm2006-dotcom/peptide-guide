import { computeDraw, type CalcWarning, type DrawResult, UNITS_PER_ML } from "./draw";
import { CalcInputError } from "./errors";
import {
  daysForDoses,
  validateDose,
  validateDosesPerWeek,
  validateSubstance,
  validateSyringe,
} from "./reconstitution";
import { floorTo, roundSig } from "./rounding";
import type { SyringeType } from "./syringe";
import { toMcg, VIAL_LIMITS, type Amount, type IuSubstanceId } from "./units";
import { LIMITS, requireIntegerInRange, requirePositive } from "./validation";

/**
 * Blend mode: 2 to 4 peptides reconstituted in one vial.
 *
 * One peptide is the anchor. Its dose sets the draw volume, and every other
 * peptide is delivered in the same proportion as it sits in the vial. The
 * maths assumes the powders add no meaningful volume and that the solution is
 * evenly mixed.
 */

export const MIN_BLEND_PEPTIDES = 2;
export const MAX_BLEND_PEPTIDES = 4;

const DIGITS = 6;
const MCG_PER_MG = 1000;

export interface BlendPeptide {
  /** Optional display name, passed through to the result. */
  label?: string;
  vialMg: number;
}

export interface BlendInput {
  peptides: readonly BlendPeptide[];
  waterMl: number;
  /** Position (from 0) of the peptide whose dose sets the draw. */
  anchorIndex: number;
  /** The anchor's dose. IU needs `substance`. */
  dose: Amount;
  syringe: SyringeType;
  dosesPerWeek?: number;
  substance?: IuSubstanceId;
}

export interface BlendComponent {
  index: number;
  label: string | null;
  vialMg: number;
  isAnchor: boolean;
  mgPerMl: number;
  mcgPerMl: number;
  mcgPerUnit: number;
  /** What one draw delivers of this peptide. */
  deliveredMcg: number;
  deliveredMg: number;
  /** Delivered amount divided by the anchor's delivered amount. */
  ratioToAnchor: number;
}

export interface BlendResult extends DrawResult {
  anchorIndex: number;
  /** The anchor's dose in mcg. */
  anchorDoseMcg: number;
  components: BlendComponent[];
  dosesPerVial: number;
  daysPerVial: number | null;
}

export function calculateBlend(input: BlendInput): BlendResult {
  const count = input.peptides.length;
  if (count < MIN_BLEND_PEPTIDES || count > MAX_BLEND_PEPTIDES) {
    throw new CalcInputError(
      "invalid-count",
      "peptides",
      `A blend needs ${MIN_BLEND_PEPTIDES} to ${MAX_BLEND_PEPTIDES} peptides.`,
    );
  }
  const vials = input.peptides.map((peptide) =>
    requirePositive(peptide.vialMg, "vial", VIAL_LIMITS.mg, "mg"),
  );
  const waterMl = requirePositive(input.waterMl, "water", LIMITS.waterMl, "mL");
  const anchorIndex = requireIntegerInRange(
    input.anchorIndex,
    "anchor",
    0,
    count - 1,
  );
  const dose = validateDose(input.dose);
  const syringe = validateSyringe(input.syringe);
  const dosesPerWeek = validateDosesPerWeek(input.dosesPerWeek);
  const substance = validateSubstance(input.substance);

  const anchorDoseMcg = toMcg(dose, substance);
  const anchorVialMg = vials[anchorIndex];
  const anchorConcentrationMcgPerMl = (anchorVialMg * MCG_PER_MG) / waterMl;

  const draw = computeDraw({
    dose: anchorDoseMcg,
    concentrationPerMl: anchorConcentrationMcgPerMl,
    basis: "mass",
    syringe,
  });

  const components = input.peptides.map((peptide, index): BlendComponent => {
    const vialMg = vials[index];
    const mcgPerMl = (vialMg * MCG_PER_MG) / waterMl;
    const deliveredMcg = (anchorDoseMcg * vialMg) / anchorVialMg;
    return {
      index,
      label: peptide.label ?? null,
      vialMg,
      isAnchor: index === anchorIndex,
      mgPerMl: roundSig(vialMg / waterMl, DIGITS),
      mcgPerMl: roundSig(mcgPerMl, DIGITS),
      mcgPerUnit: roundSig(mcgPerMl / UNITS_PER_ML, DIGITS),
      deliveredMcg: roundSig(deliveredMcg, DIGITS),
      deliveredMg: roundSig(deliveredMcg / MCG_PER_MG, DIGITS),
      ratioToAnchor: roundSig(vialMg / anchorVialMg, DIGITS),
    };
  });

  const dosesPerVial = floorTo((anchorVialMg * MCG_PER_MG) / anchorDoseMcg);
  const warnings: CalcWarning[] = [...draw.warnings];
  if (dosesPerVial === 0) {
    warnings.push({
      code: "dose-exceeds-vial",
      message:
        "The anchor dose is larger than the whole vial, so the vial holds less than one dose.",
    });
  }

  return {
    ...draw,
    warnings,
    anchorIndex,
    anchorDoseMcg: roundSig(anchorDoseMcg, DIGITS),
    components,
    dosesPerVial,
    daysPerVial:
      dosesPerWeek === null ? null : daysForDoses(dosesPerVial, dosesPerWeek),
  };
}
