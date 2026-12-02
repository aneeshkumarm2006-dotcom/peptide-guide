import { CalcInputError } from "./errors";
import { roundSig } from "./rounding";
import {
  LIMITS,
  requireOption,
  requirePositive,
  type Limits,
} from "./validation";

/**
 * Units, IU factors and the unit converter.
 *
 * IU (international unit) measures biological activity against a reference
 * standard, not mass. Only a few substances have a published mass factor, and
 * each factor below comes from a primary source that was opened and read on
 * the date in `checked`. A substance without a verifiable factor is left out.
 */

export type AmountUnit = "mcg" | "mg" | "iu";
export const AMOUNT_UNITS = ["mcg", "mg", "iu"] as const;

export type VialUnit = "mg" | "iu";
export const VIAL_UNITS = ["mg", "iu"] as const;

export const AMOUNT_UNIT_LABELS: Readonly<Record<AmountUnit, string>> = {
  mcg: "mcg",
  mg: "mg",
  iu: "IU",
};

export interface Amount {
  value: number;
  unit: AmountUnit;
}

/** Mass or IU: the common basis a calculation runs in. */
export type Basis = "mass" | "iu";

export interface Citation {
  title: string;
  publisher: string;
  url: string;
  /** Date the source was opened and the quoted line confirmed (YYYY-MM-DD). */
  checked: string;
  /** What the source says, as far as this entry relies on it. */
  supports: string;
}

export type IuSubstanceId = "hgh" | "insulin" | "hcg" | "other";
export const IU_SUBSTANCE_IDS = ["hgh", "insulin", "hcg", "other"] as const;

export type IuConversion =
  | { type: "iu-per-mg"; value: number }
  | { type: "mg-per-iu"; value: number };

export interface IuSubstance {
  id: IuSubstanceId;
  label: string;
  /** `fixed`: has a published mass factor. `variable`: IU only, no fixed mass. `not-applicable`: IU doesn't apply. */
  kind: "fixed" | "variable" | "not-applicable";
  conversion: IuConversion | null;
  /** Short form of the factor for display, or null when there isn't one. */
  factorText: string | null;
  note: string;
  citations: readonly Citation[];
}

const CHECKED = "2026-12-02";

const NIBSC_SOMATROPIN: Citation = {
  title:
    "WHO International Standard: Somatropin (recombinant DNA-derived human growth hormone), NIBSC 98/574, instructions for use (v6.0)",
  publisher: "National Institute for Biological Standards and Control (NIBSC)",
  url: "https://www.nibsc.org/documents/ifu/98-574.pdf",
  checked: CHECKED,
  supports:
    "Section 3 (Unitage) states 3.0 international units per mg of somatropin.",
};

const NIBSC_INSULIN_CURRENT: Citation = {
  title:
    "WHO 2nd International Standard for insulin, human, NIBSC 11/212, instructions for use (v2.0)",
  publisher: "National Institute for Biological Standards and Control (NIBSC)",
  url: "https://www.nibsc.org/documents/ifu/11-212.pdf",
  checked: CHECKED,
  supports:
    "Section 3 (Unitage) converts mass to IU using the internationally recognised specific activity of pure insulin, 1 IU = 0.0347 mg.",
};

const NIBSC_INSULIN_OLD: Citation = {
  title:
    "WHO International Standard: Insulin, human, NIBSC 83/500, instructions for use (v4.0)",
  publisher: "National Institute for Biological Standards and Control (NIBSC)",
  url: "https://www.nibsc.org/documents/ifu/83-500.pdf",
  checked: CHECKED,
  supports:
    "Defines one IU of human insulin as the activity in 0.03846 mg of that standard, so the unit is set by activity, and the older standard's figure differs from 0.0347 mg.",
};

const NIBSC_HCG: Citation = {
  title:
    "WHO 5th International Standard: Chorionic gonadotrophin, NIBSC 07/364, instructions for use (v3.0)",
  publisher: "National Institute for Biological Standards and Control (NIBSC)",
  url: "https://www.nibsc.org/documents/ifu/07-364.pdf",
  checked: CHECKED,
  supports:
    "Section 3 (Unitage) gives each ampoule 179 IU for immunoassay calibration and 162 IU for bioassay calibration, with no single IU-to-mass factor.",
};

export const IU_SUBSTANCES: Readonly<Record<IuSubstanceId, IuSubstance>> = {
  hgh: {
    id: "hgh",
    label: "Growth hormone (somatropin, HGH)",
    kind: "fixed",
    conversion: { type: "iu-per-mg", value: 3 },
    factorText: "1 mg = 3 IU",
    note: "Uses the WHO standard's value of 3.0 IU per mg of somatropin.",
    citations: [NIBSC_SOMATROPIN],
  },
  insulin: {
    id: "insulin",
    label: "Insulin (human)",
    kind: "fixed",
    conversion: { type: "mg-per-iu", value: 0.0347 },
    factorText: "1 IU = 0.0347 mg",
    note: "Applies to pure human insulin. An older WHO standard (83/500) used 0.03846 mg per IU, so treat the result as an approximation.",
    citations: [NIBSC_INSULIN_CURRENT, NIBSC_INSULIN_OLD],
  },
  hcg: {
    id: "hcg",
    label: "hCG (chorionic gonadotrophin)",
    kind: "variable",
    conversion: null,
    factorText: null,
    note: "hCG has no fixed conversion between IU and mass. The WHO standard assigns the same ampoule 179 IU by immunoassay and 162 IU by bioassay, so the unit depends on the method. Keep every figure in IU, or in mass, but don't convert between them.",
    citations: [NIBSC_HCG],
  },
  other: {
    id: "other",
    label: "Other peptide (measured by mass)",
    kind: "not-applicable",
    conversion: null,
    factorText: null,
    note: "IU doesn't apply to this substance. An IU is a unit of biological activity set against a reference standard for one specific substance, so it can't be turned into mass in general. Use mcg or mg.",
    citations: [NIBSC_INSULIN_OLD],
  },
};

export function getIuSubstance(id: IuSubstanceId): IuSubstance {
  return IU_SUBSTANCES[id];
}

/** Per-unit limits for dose amounts. */
export const AMOUNT_LIMITS: Readonly<Record<AmountUnit, Limits>> = {
  mcg: LIMITS.doseMcg,
  mg: LIMITS.doseMg,
  iu: LIMITS.doseIu,
};

export const VIAL_LIMITS: Readonly<Record<VialUnit, Limits>> = {
  mg: LIMITS.vialMg,
  iu: LIMITS.vialIu,
};

export const CONCENTRATION_LIMITS: Readonly<Record<AmountUnit, Limits>> = {
  mcg: LIMITS.concentrationMcgPerMl,
  mg: LIMITS.concentrationMgPerMl,
  iu: LIMITS.concentrationIuPerMl,
};

const MCG_PER_MG = 1000;

/** Significant figures kept for converted amounts. */
const CONVERSION_DIGITS = 6;

/** Converts an IU amount to mcg with the substance's fixed factor. */
function iuToMcg(iu: number, conversion: IuConversion): number {
  const mg =
    conversion.type === "iu-per-mg"
      ? iu / conversion.value
      : iu * conversion.value;
  return mg * MCG_PER_MG;
}

function mcgToIu(mcg: number, conversion: IuConversion): number {
  const mg = mcg / MCG_PER_MG;
  return conversion.type === "iu-per-mg"
    ? mg * conversion.value
    : mg / conversion.value;
}

function conversionFor(substance: IuSubstanceId | undefined): IuConversion {
  const id = substance ?? "other";
  const entry = IU_SUBSTANCES[id];
  if (entry.conversion === null) {
    throw new CalcInputError(
      "iu-not-convertible",
      "substance",
      entry.kind === "variable"
        ? `${entry.label} has no fixed conversion between IU and mass. Keep the vial, dose and concentration all in IU.`
        : "IU can't be converted to mass without a substance that has a published factor (growth hormone or insulin).",
    );
  }
  return entry.conversion;
}

/** Mass in mcg for any amount. IU needs a substance with a fixed factor. */
export function toMcg(
  amount: Amount,
  substance: IuSubstanceId | undefined,
): number {
  if (amount.unit === "mcg") return amount.value;
  if (amount.unit === "mg") return amount.value * MCG_PER_MG;
  return iuToMcg(amount.value, conversionFor(substance));
}

export interface ResolvedAmounts {
  basis: Basis;
  /** The amounts in the same order they came in: mcg for `mass`, IU for `iu`. */
  values: number[];
}

/**
 * Puts amounts on one basis. All IU stays in IU (so hCG works without a
 * conversion). Anything else becomes mcg, and IU mixed with mass needs a
 * substance that has a fixed factor.
 */
export function resolveBasis(
  amounts: readonly Amount[],
  substance: IuSubstanceId | undefined,
): ResolvedAmounts {
  if (amounts.every((amount) => amount.unit === "iu")) {
    return { basis: "iu", values: amounts.map((amount) => amount.value) };
  }
  return {
    basis: "mass",
    values: amounts.map((amount) => toMcg(amount, substance)),
  };
}

export type ConversionStatus =
  | "ok"
  | "no-fixed-conversion"
  | "iu-not-applicable";

export interface ConversionInput {
  value: number;
  from: AmountUnit;
  to: AmountUnit;
  substance?: IuSubstanceId;
}

export interface ConversionResult {
  status: ConversionStatus;
  /** The converted amount, or null when there is no valid conversion. */
  value: number | null;
  from: AmountUnit;
  to: AmountUnit;
  substance: IuSubstanceId | null;
  factorText: string | null;
  /** Plain-English notes to show next to the result. */
  notes: string[];
  citations: readonly Citation[];
}

/**
 * mcg ↔ mg ↔ IU. mcg ↔ mg is exact. IU needs a substance with a published
 * factor; for hCG and for substances where IU doesn't apply the result is
 * `null` with a note explaining why.
 */
export function convertUnits(input: ConversionInput): ConversionResult {
  const from = requireOption(input.from, AMOUNT_UNITS, "from");
  const to = requireOption(input.to, AMOUNT_UNITS, "to");
  const substanceId =
    input.substance === undefined
      ? undefined
      : requireOption(input.substance, IU_SUBSTANCE_IDS, "substance");
  const value = requirePositive(
    input.value,
    "value",
    LIMITS.converterAmount,
    AMOUNT_UNIT_LABELS[from],
  );

  const base = {
    from,
    to,
    substance: substanceId ?? null,
    factorText: null,
    citations: [],
  };

  if (from === to) {
    return { ...base, status: "ok", value, notes: [] };
  }

  if (from !== "iu" && to !== "iu") {
    const mcg = from === "mcg" ? value : value * MCG_PER_MG;
    const converted = to === "mcg" ? mcg : mcg / MCG_PER_MG;
    return {
      ...base,
      status: "ok",
      value: roundSig(converted, CONVERSION_DIGITS),
      notes: ["1 mg = 1,000 mcg."],
    };
  }

  const substance = IU_SUBSTANCES[substanceId ?? "other"];
  if (substance.conversion === null) {
    return {
      ...base,
      substance: substance.id,
      status:
        substance.kind === "variable" ? "no-fixed-conversion" : "iu-not-applicable",
      value: null,
      notes: [substance.note],
      citations: substance.citations,
    };
  }

  let converted: number;
  if (from === "iu") {
    const mcg = iuToMcg(value, substance.conversion);
    converted = to === "mcg" ? mcg : mcg / MCG_PER_MG;
  } else {
    const mcg = from === "mcg" ? value : value * MCG_PER_MG;
    converted = mcgToIu(mcg, substance.conversion);
  }
  return {
    ...base,
    substance: substance.id,
    factorText: substance.factorText,
    status: "ok",
    value: roundSig(converted, CONVERSION_DIGITS),
    notes: [substance.note],
    citations: substance.citations,
  };
}
