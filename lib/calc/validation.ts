import {
  CalcInputError,
  FIELD_LABELS,
  type CalcField,
} from "./errors";

export interface Limits {
  readonly min: number;
  readonly max: number;
}

/**
 * Sanity bounds. A value outside them is almost certainly a typing slip
 * (an extra zero, a unit mix-up), so it gets a typed error instead of a result.
 */
export const LIMITS = {
  vialMg: { min: 0.001, max: 1000 },
  vialIu: { min: 1, max: 1_000_000 },
  waterMl: { min: 0.01, max: 100 },
  doseMcg: { min: 0.01, max: 1_000_000 },
  doseMg: { min: 0.00001, max: 1000 },
  doseIu: { min: 0.001, max: 1_000_000 },
  concentrationMgPerMl: { min: 0.00001, max: 100_000 },
  concentrationMcgPerMl: { min: 0.01, max: 100_000_000 },
  concentrationIuPerMl: { min: 0.001, max: 10_000_000 },
  dosesPerWeek: { min: 0.1, max: 70 },
  converterAmount: { min: 0.000001, max: 1_000_000_000 },
} as const satisfies Record<string, Limits>;

function describe(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 8 });
}

/** Accepts only real, finite numbers. NaN, Infinity, strings and undefined fail. */
export function requireFinite(value: unknown, field: CalcField): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new CalcInputError(
      "not-a-number",
      field,
      `${FIELD_LABELS[field]} must be a number.`,
    );
  }
  return value;
}

/** Accepts a finite number above zero and inside `limits`. */
export function requirePositive(
  value: unknown,
  field: CalcField,
  limits: Limits,
  unit: string,
): number {
  const label = FIELD_LABELS[field];
  const number = requireFinite(value, field);
  if (number === 0) {
    throw new CalcInputError("zero", field, `${label} can't be zero.`);
  }
  if (number < 0) {
    throw new CalcInputError("negative", field, `${label} can't be negative.`);
  }
  if (number < limits.min) {
    throw new CalcInputError(
      "too-small",
      field,
      `${label} is too small to be realistic (minimum ${describe(limits.min)} ${unit}).`,
    );
  }
  if (number > limits.max) {
    throw new CalcInputError(
      "too-large",
      field,
      `${label} is too large to be realistic (maximum ${describe(limits.max)} ${unit}).`,
    );
  }
  return number;
}

/** Accepts one of a fixed list of strings. */
export function requireOption<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: CalcField,
): T {
  const match = allowed.find((option) => option === value);
  if (match === undefined) {
    throw new CalcInputError(
      "invalid-option",
      field,
      `${FIELD_LABELS[field]} must be one of: ${allowed.join(", ")}.`,
    );
  }
  return match;
}

/** Accepts a whole number from `min` to `max` inclusive. */
export function requireIntegerInRange(
  value: unknown,
  field: CalcField,
  min: number,
  max: number,
): number {
  const number = requireFinite(value, field);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new CalcInputError(
      "invalid-option",
      field,
      `${FIELD_LABELS[field]} must be a whole number from ${min} to ${max}.`,
    );
  }
  return number;
}
