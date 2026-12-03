/**
 * Typed input errors for the calculators.
 *
 * Every calculator throws `CalcInputError` for bad input (zero, negative,
 * NaN, absurd sizes, unknown options). The UI can catch it, or call a
 * calculator through `attempt()` to get a result object instead.
 */

export type CalcErrorCode =
  /** NaN, Infinity, or not a number at all. */
  | "not-a-number"
  | "zero"
  | "negative"
  /** Positive, but below the smallest value the calculators accept. */
  | "too-small"
  /** Above the largest value the calculators treat as realistic. */
  | "too-large"
  /** A unit, syringe or substance that isn't in the allowed list. */
  | "invalid-option"
  /** Wrong number of items, e.g. a blend with one peptide. */
  | "invalid-count"
  /** IU was asked to convert to or from mass for a substance with no fixed factor. */
  | "iu-not-convertible"
  /** A rounding helper was given an unusable precision. */
  | "invalid-precision";

export type CalcField =
  | "vial"
  | "vialUnit"
  | "water"
  | "dose"
  | "doseUnit"
  | "concentration"
  | "concentrationUnit"
  | "syringe"
  | "dosesPerWeek"
  | "substance"
  | "value"
  | "from"
  | "to"
  | "peptides"
  | "anchor"
  | "precision"
  | "halfLife"
  | "elapsed"
  | "timeUnit"
  | "amount"
  | "remaining"
  | "shelfLife"
  | "daysSince"
  | "mixedOn"
  | "today"
  | "doses"
  | "vials"
  | "waters";

export const FIELD_LABELS: Readonly<Record<CalcField, string>> = {
  vial: "Vial size",
  vialUnit: "Vial unit",
  water: "Water volume",
  dose: "Dose",
  doseUnit: "Dose unit",
  concentration: "Concentration",
  concentrationUnit: "Concentration unit",
  syringe: "Syringe",
  dosesPerWeek: "Doses per week",
  substance: "Substance",
  value: "Amount",
  from: "From unit",
  to: "To unit",
  peptides: "Peptides",
  anchor: "Anchor peptide",
  precision: "Precision",
  halfLife: "Half-life",
  elapsed: "Time since the dose",
  timeUnit: "Time unit",
  amount: "Amount",
  remaining: "Remaining amount",
  shelfLife: "Storage limit",
  daysSince: "Days since mixing",
  mixedOn: "Mixing date",
  today: "Today's date",
  doses: "Doses",
  vials: "Vial sizes",
  waters: "Water volumes",
};

export class CalcInputError extends Error {
  readonly code: CalcErrorCode;
  readonly field: CalcField;

  constructor(code: CalcErrorCode, field: CalcField, message: string) {
    super(message);
    this.name = "CalcInputError";
    this.code = code;
    this.field = field;
  }
}

export type CalcResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: CalcInputError };

/**
 * Runs a calculator and returns `{ ok, value }` or `{ ok: false, error }`.
 * Only `CalcInputError` is caught: a genuine bug still throws.
 */
export function attempt<T>(run: () => T): CalcResult<T> {
  try {
    return { ok: true, value: run() };
  } catch (error) {
    if (error instanceof CalcInputError) {
      return { ok: false, error };
    }
    throw error;
  }
}
