import { describe, expect, it } from "vitest";
import { CalcInputError } from "./errors";
import {
  CLEARED_TARGETS_PERCENT,
  ELAPSED_MAX_HOURS,
  MILESTONE_COUNT,
  TIME_UNITS,
  TIME_UNIT_LABELS,
  bestTimeUnit,
  calculateClearance,
  clearanceMilestones,
  hoursUntilRemaining,
  remainingFraction,
  toHours,
} from "./half-life";

const codeOf = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error instanceof CalcInputError
      ? `${error.code}:${error.field}`
      : "other";
  }
  return "none";
};

describe("units of time", () => {
  it("lists every unit with a label", () => {
    expect(TIME_UNITS).toEqual(["minutes", "hours", "days", "weeks"]);
    expect(TIME_UNIT_LABELS.weeks).toBe("weeks");
  });

  it("converts each unit to hours", () => {
    expect(toHours({ value: 90, unit: "minutes" })).toBe(1.5);
    expect(toHours({ value: 6, unit: "hours" })).toBe(6);
    expect(toHours({ value: 2, unit: "days" })).toBe(48);
    expect(toHours({ value: 1, unit: "weeks" })).toBe(168);
  });

  it("rejects a bad unit or a non-number", () => {
    expect(
      codeOf(() => toHours({ value: 1, unit: "years" as never })),
    ).toBe("invalid-option:timeUnit");
    expect(codeOf(() => toHours({ value: Number.NaN, unit: "hours" }))).toBe(
      "not-a-number:elapsed",
    );
    expect(
      codeOf(() => toHours({ value: Number.NaN, unit: "hours" }, "halfLife")),
    ).toBe("not-a-number:halfLife");
  });
});

describe("remaining fraction (hand-worked)", () => {
  /*
   * First-order elimination: fraction = 0.5 ^ (elapsed ÷ half-life).
   *   one half-life  → 0.5
   *   two half-lives → 0.25
   *   half a half-life → 0.5 ^ 0.5 = 0.70710678…
   */
  it("halves each half-life", () => {
    expect(remainingFraction(24, 0)).toBe(1);
    expect(remainingFraction(24, 24)).toBe(0.5);
    expect(remainingFraction(24, 48)).toBe(0.25);
    expect(remainingFraction(24, 12)).toBeCloseTo(Math.SQRT1_2, 12);
  });
});

describe("time to a remaining percent", () => {
  /*
   * 12.5% left is 3 half-lives. With a 24-hour half-life that is 72 hours.
   * 1% left is log2(100) = 6.643856… half-lives → 159.45 hours.
   */
  it("works out whole and fractional half-lives", () => {
    expect(hoursUntilRemaining(24, 50)).toBe(24);
    expect(hoursUntilRemaining(24, 12.5)).toBe(72);
    expect(hoursUntilRemaining(24, 1)).toBeCloseTo(159.452, 2);
  });

  it("rejects a percent outside 0 to 100, and a bad half-life", () => {
    expect(codeOf(() => hoursUntilRemaining(24, 0))).toBe("invalid-option:remaining");
    expect(codeOf(() => hoursUntilRemaining(24, 100))).toBe("invalid-option:remaining");
    expect(codeOf(() => hoursUntilRemaining(24, -5))).toBe("invalid-option:remaining");
    expect(codeOf(() => hoursUntilRemaining(24, Number.NaN))).toBe(
      "invalid-option:remaining",
    );
    expect(codeOf(() => hoursUntilRemaining(24, "50" as never))).toBe(
      "invalid-option:remaining",
    );
    expect(codeOf(() => hoursUntilRemaining(0, 50))).toBe("zero:halfLife");
  });
});

describe("milestones (hand-worked)", () => {
  /*
   * Half-life 6 hours: 6 h → 50%, 12 h → 25%, 18 h → 12.5%, 24 h → 6.25%,
   * 30 h → 3.125%, 36 h → 1.5625%, 42 h → 0.78125%.
   */
  it("lists seven half-lives by default", () => {
    const rows = clearanceMilestones(6);
    expect(rows).toHaveLength(MILESTONE_COUNT);
    expect(rows[0]).toEqual({
      halfLives: 1,
      hours: 6,
      remainingPercent: 50,
      clearedPercent: 50,
    });
    expect(rows[2]).toEqual({
      halfLives: 3,
      hours: 18,
      remainingPercent: 12.5,
      clearedPercent: 87.5,
    });
    expect(rows[6]).toEqual({
      halfLives: 7,
      hours: 42,
      remainingPercent: 0.78125,
      clearedPercent: 99.2188,
    });
  });

  it("honours a custom count and rejects a bad half-life", () => {
    expect(clearanceMilestones(6, 2)).toHaveLength(2);
    expect(codeOf(() => clearanceMilestones(-1))).toBe("negative:halfLife");
  });
});

describe("calculateClearance", () => {
  /*
   * Half-life 168 h (7 days), 14 days since the dose:
   *   2 half-lives → 25% left, 75% cleared
   *   with a 4 mg amount: 1 mg left, 3 mg cleared
   *   times: 50% at 168 h (1 half-life), 90% at 168 × log2(10) = 558.06 h,
   *   95% at 168 × log2(20) = 726.06 h, 99% at 168 × log2(100) = 1116.1 h.
   */
  it("returns the remaining fraction, amount and targets", () => {
    const result = calculateClearance({
      halfLifeHours: 168,
      elapsed: { value: 14, unit: "days" },
      amount: 4,
    });
    expect(result).toMatchObject({
      halfLifeHours: 168,
      elapsedHours: 336,
      halfLivesElapsed: 2,
      remainingFraction: 0.25,
      remainingPercent: 25,
      clearedPercent: 75,
      remainingAmount: 1,
      clearedAmount: 3,
      wholeHalfLives: 2,
    });
    expect(result.targets.map((target) => target.clearedPercent)).toEqual([
      ...CLEARED_TARGETS_PERCENT,
    ]);
    expect(result.targets[0]).toEqual({
      clearedPercent: 50,
      hours: 168,
      halfLives: 1,
    });
    expect(result.targets[1]?.hours).toBeCloseTo(558.06, 1);
    expect(result.targets[2]?.hours).toBeCloseTo(726.06, 1);
    expect(result.targets[3]?.hours).toBeCloseTo(1116.1, 0);
  });

  it("leaves the amounts null when none is given, and accepts zero time", () => {
    const result = calculateClearance({
      halfLifeHours: 2,
      elapsed: { value: 0, unit: "hours" },
    });
    expect(result.remainingAmount).toBeNull();
    expect(result.clearedAmount).toBeNull();
    expect(result.remainingPercent).toBe(100);
    expect(result.clearedPercent).toBe(0);
    expect(result.wholeHalfLives).toBe(0);
  });

  it("reports a fractional number of half-lives", () => {
    const result = calculateClearance({
      halfLifeHours: 4,
      elapsed: { value: 90, unit: "minutes" },
    });
    expect(result.halfLivesElapsed).toBe(0.375);
    expect(result.wholeHalfLives).toBe(0);
    expect(result.remainingPercent).toBeCloseTo(77.1, 1);
  });

  it("rejects bad input with typed errors", () => {
    const base = { halfLifeHours: 24, elapsed: { value: 1, unit: "hours" as const } };
    expect(codeOf(() => calculateClearance({ ...base, halfLifeHours: 0 }))).toBe(
      "zero:halfLife",
    );
    expect(
      codeOf(() => calculateClearance({ ...base, halfLifeHours: 0.001 })),
    ).toBe("too-small:halfLife");
    expect(
      codeOf(() => calculateClearance({ ...base, halfLifeHours: 1_000_000 })),
    ).toBe("too-large:halfLife");
    expect(
      codeOf(() =>
        calculateClearance({ ...base, elapsed: { value: -1, unit: "hours" } }),
      ),
    ).toBe("negative:elapsed");
    expect(
      codeOf(() =>
        calculateClearance({
          ...base,
          elapsed: { value: ELAPSED_MAX_HOURS + 1, unit: "hours" },
        }),
      ),
    ).toBe("too-large:elapsed");
    expect(codeOf(() => calculateClearance({ ...base, amount: 0 }))).toBe(
      "zero:amount",
    );
    expect(codeOf(() => calculateClearance({ ...base, amount: -3 }))).toBe(
      "negative:amount",
    );
  });
});

describe("bestTimeUnit", () => {
  it("picks the largest sensible unit", () => {
    expect(bestTimeUnit(504)).toEqual({ value: 3, unit: "weeks" });
    expect(bestTimeUnit(72)).toEqual({ value: 3, unit: "days" });
    expect(bestTimeUnit(6)).toEqual({ value: 6, unit: "hours" });
    expect(bestTimeUnit(1)).toEqual({ value: 1, unit: "hours" });
    expect(bestTimeUnit(0.5)).toEqual({ value: 30, unit: "minutes" });
    expect(bestTimeUnit(-0.5)).toEqual({ value: -30, unit: "minutes" });
  });

  it("rejects a non-number", () => {
    expect(codeOf(() => bestTimeUnit(Number.NaN))).toBe("not-a-number:elapsed");
  });
});
