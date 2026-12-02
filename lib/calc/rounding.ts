import { CalcInputError } from "./errors";

/**
 * Rounding helpers with explicit precision.
 *
 * Plain `Math.round(x * 100) / 100` and `toFixed` both misbehave on binary
 * floats (1.005 rounds to 1, 0.1 + 0.2 is 0.30000000000000004). These helpers
 * shift the decimal point through exponent notation instead, so a value like
 * 1.005 rounds to 1.01 and results never carry floating-point noise.
 */

export const MAX_DECIMALS = 10;

/** Digits used to absorb float noise before `floorTo` / `ceilTo`. */
const TOLERANCE_DIGITS = 9;

/** Shifts the decimal point of `value` by `places` using exponent notation. */
function shift(value: number, places: number): number {
  const [mantissa, exponent = "0"] = String(value).split("e");
  return Number(`${mantissa}e${Number(exponent) + places}`);
}

/** Maps -0 to 0 so results never print as "-0". */
function normaliseZero(value: number): number {
  return value === 0 ? 0 : value;
}

function assertFinite(value: number): void {
  if (!Number.isFinite(value)) {
    throw new CalcInputError(
      "not-a-number",
      "value",
      "Amount must be a finite number.",
    );
  }
}

function assertDecimals(decimals: number): void {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > MAX_DECIMALS) {
    throw new CalcInputError(
      "invalid-precision",
      "precision",
      `Decimals must be a whole number from 0 to ${MAX_DECIMALS}.`,
    );
  }
}

function roundRaw(value: number, decimals: number): number {
  const sign = value < 0 ? -1 : 1;
  const rounded = Math.round(shift(Math.abs(value), decimals));
  return normaliseZero(sign * shift(rounded, -decimals));
}

/**
 * Rounds half away from zero to `decimals` places.
 * `roundTo(1.005, 2) === 1.01`, `roundTo(0.1 + 0.2, 10) === 0.3`.
 */
export function roundTo(value: number, decimals: number): number {
  assertFinite(value);
  assertDecimals(decimals);
  return roundRaw(value, decimals);
}

/**
 * Rounds to `digits` significant figures. Used for results whose size can vary
 * by orders of magnitude (concentrations, converted amounts).
 */
export function roundSig(value: number, digits: number): number {
  assertFinite(value);
  if (!Number.isInteger(digits) || digits < 1 || digits > 15) {
    throw new CalcInputError(
      "invalid-precision",
      "precision",
      "Significant figures must be a whole number from 1 to 15.",
    );
  }
  return normaliseZero(Number(value.toPrecision(digits)));
}

/**
 * Rounds down to `decimals` places, ignoring float noise below 1e-9.
 * `floorTo(49.99999999999999, 0) === 50` (a vial of exactly 50 doses),
 * while `floorTo(49.9, 0) === 49`.
 */
export function floorTo(value: number, decimals = 0): number {
  assertFinite(value);
  assertDecimals(decimals);
  const cleaned = roundRaw(value, decimals + TOLERANCE_DIGITS);
  return normaliseZero(shift(Math.floor(shift(cleaned, decimals)), -decimals));
}

/** Rounds up to `decimals` places, ignoring float noise below 1e-9. */
export function ceilTo(value: number, decimals = 0): number {
  assertFinite(value);
  assertDecimals(decimals);
  const cleaned = roundRaw(value, decimals + TOLERANCE_DIGITS);
  return normaliseZero(shift(Math.ceil(shift(cleaned, decimals)), -decimals));
}

/** Rounds to the nearest multiple of `step` (for example 0.5 for half units). */
export function roundToStep(value: number, step: number): number {
  assertFinite(value);
  if (!Number.isFinite(step) || step <= 0) {
    throw new CalcInputError(
      "invalid-precision",
      "precision",
      "Step must be a positive number.",
    );
  }
  const steps = roundRaw(value / step, 0);
  return roundRaw(steps * step, MAX_DECIMALS);
}
