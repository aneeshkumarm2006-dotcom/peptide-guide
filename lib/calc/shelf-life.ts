import { CalcInputError } from "./errors";
import { roundSig } from "./rounding";
import {
  requireIntegerInRange,
  requirePositive,
  type Limits,
} from "./validation";

/**
 * Days left after mixing.
 *
 * Maths only. The storage limit comes from a cited source (a label or a
 * study), never from this tool. Day 0 is the day the vial was mixed. The
 * use-by date is the mixing date plus the limit, and that day still counts as
 * usable.
 */

export const SHELF_LIFE_LIMITS = { min: 1, max: 3650 } as const satisfies Limits;
export const MAX_DAYS_SINCE_MIXING = 3650;

const MS_PER_DAY = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type ShelfLifeStatus = "ok" | "last-day" | "expired";

export interface ShelfLifeInput {
  /** The cited limit, in days after mixing. */
  shelfLifeDays: number;
  /** Whole days since the vial was mixed. */
  daysSinceMixed: number;
}

export interface ShelfLifeResult {
  shelfLifeDays: number;
  daysSinceMixed: number;
  /** Zero once the limit is reached or passed. */
  daysLeft: number;
  /** Days past the limit (zero while inside it). */
  daysOver: number;
  /** Share of the limit used, from 0 to 100 (capped at 100). */
  percentUsed: number;
  status: ShelfLifeStatus;
}

export function calculateShelfLife(input: ShelfLifeInput): ShelfLifeResult {
  const shelfLifeDays = requirePositive(
    input.shelfLifeDays,
    "shelfLife",
    SHELF_LIFE_LIMITS,
    "days",
  );
  const daysSinceMixed = requireIntegerInRange(
    input.daysSinceMixed,
    "daysSince",
    0,
    MAX_DAYS_SINCE_MIXING,
  );

  const daysLeft = Math.max(0, shelfLifeDays - daysSinceMixed);
  const daysOver = Math.max(0, daysSinceMixed - shelfLifeDays);
  const percentUsed = Math.min(100, (daysSinceMixed / shelfLifeDays) * 100);

  let status: ShelfLifeStatus = "ok";
  if (daysOver > 0) {
    status = "expired";
  } else if (daysLeft === 0) {
    status = "last-day";
  }

  return {
    shelfLifeDays,
    daysSinceMixed,
    daysLeft: roundSig(daysLeft, 6),
    daysOver: roundSig(daysOver, 6),
    percentUsed: roundSig(percentUsed, 4),
    status,
  };
}

/** Parses `YYYY-MM-DD` into a UTC timestamp. Throws for anything else, including 2026-02-31. */
function parseIsoDate(value: unknown, field: "mixedOn" | "today"): number {
  const match = typeof value === "string" ? ISO_DATE.exec(value) : null;
  if (!match) {
    throw new CalcInputError(
      "invalid-option",
      field,
      "Enter the date as year-month-day.",
    );
  }
  const [, year, month, day] = match;
  const timestamp = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const roundTrip = new Date(timestamp).toISOString().slice(0, 10);
  if (roundTrip !== value) {
    throw new CalcInputError(
      "invalid-option",
      field,
      "That date doesn't exist on the calendar.",
    );
  }
  return timestamp;
}

/** Whole days from the mixing date to today. Negative when the mixing date is in the future. */
export function daysSinceMixing(mixedOn: string, today: string): number {
  const mixed = parseIsoDate(mixedOn, "mixedOn");
  const now = parseIsoDate(today, "today");
  return Math.round((now - mixed) / MS_PER_DAY);
}

/** The last day the cited limit covers: the mixing date plus the limit. */
export function lastUsableDate(mixedOn: string, shelfLifeDays: number): string {
  const mixed = parseIsoDate(mixedOn, "mixedOn");
  const days = requirePositive(
    shelfLifeDays,
    "shelfLife",
    SHELF_LIFE_LIMITS,
    "days",
  );
  return new Date(mixed + Math.round(days) * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}
