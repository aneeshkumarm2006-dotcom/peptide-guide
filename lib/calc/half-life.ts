import { CalcInputError } from "./errors";
import { floorTo, roundSig } from "./rounding";
import {
  requireFinite,
  requireOption,
  requirePositive,
  type Limits,
} from "./validation";

/**
 * Half-life and clearance.
 *
 * Maths only. It assumes first-order elimination: the amount left halves every
 * half-life. It says nothing about absorption, repeated doses or how one
 * person differs from the average the half-life was measured in.
 */

export const TIME_UNITS = ["minutes", "hours", "days", "weeks"] as const;
export type TimeUnit = (typeof TIME_UNITS)[number];

export const TIME_UNIT_LABELS: Readonly<Record<TimeUnit, string>> = {
  minutes: "minutes",
  hours: "hours",
  days: "days",
  weeks: "weeks",
};

const HOURS_PER_UNIT: Readonly<Record<TimeUnit, number>> = {
  minutes: 1 / 60,
  hours: 1,
  days: 24,
  weeks: 168,
};

/** A half-life shorter than a minute or longer than about 11 years is a typing slip. */
export const HALF_LIFE_LIMITS = { min: 1 / 60, max: 100_000 } as const satisfies Limits;

/** The longest time since a dose the tool accepts (about 11 years, in hours). */
export const ELAPSED_MAX_HOURS = 100_000;

const DIGITS = 6;

/** Whole half-lives shown in the milestone table. */
export const MILESTONE_COUNT = 7;

/** Fractions cleared that the tool reports a time for. */
export const CLEARED_TARGETS_PERCENT = [50, 90, 95, 99] as const;

export interface TimeAmount {
  value: number;
  unit: TimeUnit;
}

/** Converts a duration to hours. `field` names the input in any error. */
export function toHours(
  amount: TimeAmount,
  field: "elapsed" | "halfLife" = "elapsed",
): number {
  const unit = requireOption(amount.unit, TIME_UNITS, "timeUnit");
  const value = requireFinite(amount.value, field);
  return value * HOURS_PER_UNIT[unit];
}

function validateHalfLifeHours(value: unknown): number {
  return requirePositive(value, "halfLife", HALF_LIFE_LIMITS, "hours");
}

/** Accepts zero (a dose taken just now) up to `ELAPSED_MAX_HOURS`. */
function requireElapsedHours(amount: TimeAmount): number {
  const hours = toHours(amount);
  if (hours < 0) {
    throw new CalcInputError(
      "negative",
      "elapsed",
      "Time since the dose can't be negative.",
    );
  }
  if (hours > ELAPSED_MAX_HOURS) {
    throw new CalcInputError(
      "too-large",
      "elapsed",
      "Time since the dose is too large to be realistic (maximum about 11 years).",
    );
  }
  return hours;
}

/** Fraction of a dose left after `elapsedHours`, from 0 to 1. */
export function remainingFraction(
  halfLifeHours: number,
  elapsedHours: number,
): number {
  return 0.5 ** (elapsedHours / halfLifeHours);
}

/** Hours until `remainingPercent` (above 0, below 100) of a dose is left. */
export function hoursUntilRemaining(
  halfLifeHours: number,
  remainingPercent: number,
): number {
  const half = validateHalfLifeHours(halfLifeHours);
  if (
    typeof remainingPercent !== "number" ||
    !Number.isFinite(remainingPercent) ||
    remainingPercent <= 0 ||
    remainingPercent >= 100
  ) {
    throw new CalcInputError(
      "invalid-option",
      "remaining",
      "Remaining percent must be above 0 and below 100.",
    );
  }
  return roundSig(half * Math.log2(100 / remainingPercent), DIGITS);
}

export interface ClearanceMilestone {
  /** Whole half-lives that have passed. */
  halfLives: number;
  hours: number;
  remainingPercent: number;
  clearedPercent: number;
}

/** Remaining and cleared percent after 1, 2, 3 ... whole half-lives. */
export function clearanceMilestones(
  halfLifeHours: number,
  count: number = MILESTONE_COUNT,
): ClearanceMilestone[] {
  const half = validateHalfLifeHours(halfLifeHours);
  const milestones: ClearanceMilestone[] = [];
  for (let halfLives = 1; halfLives <= count; halfLives += 1) {
    const remaining = remainingFraction(half, half * halfLives) * 100;
    milestones.push({
      halfLives,
      hours: roundSig(half * halfLives, DIGITS),
      remainingPercent: roundSig(remaining, DIGITS),
      clearedPercent: roundSig(100 - remaining, DIGITS),
    });
  }
  return milestones;
}

export interface ClearanceTarget {
  clearedPercent: number;
  hours: number;
  halfLives: number;
}

export interface ClearanceInput {
  /** The published half-life, in hours. */
  halfLifeHours: number;
  elapsed: TimeAmount;
  /** Optional dose, in any one unit. Returned in that same unit. */
  amount?: number;
}

export interface ClearanceResult {
  halfLifeHours: number;
  elapsedHours: number;
  /** How many half-lives have passed (can be a fraction). */
  halfLivesElapsed: number;
  remainingFraction: number;
  remainingPercent: number;
  clearedPercent: number;
  /** Null when no amount was entered. */
  remainingAmount: number | null;
  clearedAmount: number | null;
  /** Whole half-lives that have fully passed. */
  wholeHalfLives: number;
  targets: ClearanceTarget[];
}

export function calculateClearance(input: ClearanceInput): ClearanceResult {
  const halfLifeHours = validateHalfLifeHours(input.halfLifeHours);
  const elapsedHours = requireElapsedHours(input.elapsed);
  const amount =
    input.amount === undefined
      ? null
      : requirePositive(
          input.amount,
          "amount",
          { min: 0.000001, max: 1_000_000_000 },
          "",
        );

  const fraction = remainingFraction(halfLifeHours, elapsedHours);
  const remainingPercent = roundSig(fraction * 100, DIGITS);
  const halfLivesElapsed = roundSig(elapsedHours / halfLifeHours, DIGITS);

  return {
    halfLifeHours,
    elapsedHours: roundSig(elapsedHours, DIGITS),
    halfLivesElapsed,
    remainingFraction: roundSig(fraction, DIGITS),
    remainingPercent,
    clearedPercent: roundSig(100 - fraction * 100, DIGITS),
    remainingAmount: amount === null ? null : roundSig(amount * fraction, DIGITS),
    clearedAmount:
      amount === null ? null : roundSig(amount * (1 - fraction), DIGITS),
    wholeHalfLives: floorTo(elapsedHours / halfLifeHours),
    targets: CLEARED_TARGETS_PERCENT.map((clearedPercent) => {
      const hours = hoursUntilRemaining(halfLifeHours, 100 - clearedPercent);
      return {
        clearedPercent,
        hours,
        halfLives: roundSig(hours / halfLifeHours, DIGITS),
      };
    }),
  };
}

/** Largest unit that gives a number of 1 or more, for display ("7 days", "45 minutes"). */
export function bestTimeUnit(hours: number): TimeAmount {
  const value = requireFinite(hours, "elapsed");
  const absolute = Math.abs(value);
  if (absolute >= HOURS_PER_UNIT.weeks * 2) {
    return { value: roundSig(value / HOURS_PER_UNIT.weeks, 4), unit: "weeks" };
  }
  if (absolute >= HOURS_PER_UNIT.days * 2) {
    return { value: roundSig(value / HOURS_PER_UNIT.days, 4), unit: "days" };
  }
  if (absolute >= 1) {
    return { value: roundSig(value, 4), unit: "hours" };
  }
  return { value: roundSig(value * 60, 4), unit: "minutes" };
}
