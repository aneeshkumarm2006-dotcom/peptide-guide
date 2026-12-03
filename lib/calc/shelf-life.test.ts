import { describe, expect, it } from "vitest";
import { CalcInputError } from "./errors";
import {
  MAX_DAYS_SINCE_MIXING,
  calculateShelfLife,
  daysSinceMixing,
  lastUsableDate,
} from "./shelf-life";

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

describe("calculateShelfLife (hand-worked)", () => {
  /*
   * A 28-day limit, mixed 10 days ago: 18 days left, 10 ÷ 28 = 35.71% used.
   * On day 28 it is the last usable day. On day 30 it is 2 days over.
   */
  it("counts the days left inside the limit", () => {
    expect(calculateShelfLife({ shelfLifeDays: 28, daysSinceMixed: 10 })).toEqual({
      shelfLifeDays: 28,
      daysSinceMixed: 10,
      daysLeft: 18,
      daysOver: 0,
      percentUsed: 35.71,
      status: "ok",
    });
  });

  it("marks the last usable day", () => {
    const result = calculateShelfLife({ shelfLifeDays: 28, daysSinceMixed: 28 });
    expect(result).toMatchObject({
      daysLeft: 0,
      daysOver: 0,
      percentUsed: 100,
      status: "last-day",
    });
  });

  it("marks an expired vial and caps the percent at 100", () => {
    const result = calculateShelfLife({ shelfLifeDays: 28, daysSinceMixed: 30 });
    expect(result).toMatchObject({
      daysLeft: 0,
      daysOver: 2,
      percentUsed: 100,
      status: "expired",
    });
  });

  it("accepts day zero and a fractional limit", () => {
    expect(
      calculateShelfLife({ shelfLifeDays: 1.5, daysSinceMixed: 0 }),
    ).toMatchObject({ daysLeft: 1.5, percentUsed: 0, status: "ok" });
  });

  it("rejects bad input with typed errors", () => {
    expect(
      codeOf(() => calculateShelfLife({ shelfLifeDays: 0, daysSinceMixed: 1 })),
    ).toBe("zero:shelfLife");
    expect(
      codeOf(() => calculateShelfLife({ shelfLifeDays: 0.5, daysSinceMixed: 1 })),
    ).toBe("too-small:shelfLife");
    expect(
      codeOf(() => calculateShelfLife({ shelfLifeDays: 5000, daysSinceMixed: 1 })),
    ).toBe("too-large:shelfLife");
    expect(
      codeOf(() => calculateShelfLife({ shelfLifeDays: 28, daysSinceMixed: -1 })),
    ).toBe("invalid-option:daysSince");
    expect(
      codeOf(() => calculateShelfLife({ shelfLifeDays: 28, daysSinceMixed: 2.5 })),
    ).toBe("invalid-option:daysSince");
    expect(
      codeOf(() =>
        calculateShelfLife({
          shelfLifeDays: 28,
          daysSinceMixed: MAX_DAYS_SINCE_MIXING + 1,
        }),
      ),
    ).toBe("invalid-option:daysSince");
  });
});

describe("dates", () => {
  it("counts whole days between two dates, across a month end and a leap day", () => {
    expect(daysSinceMixing("2026-12-01", "2026-12-03")).toBe(2);
    expect(daysSinceMixing("2026-01-30", "2026-03-01")).toBe(30);
    expect(daysSinceMixing("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysSinceMixing("2026-12-03", "2026-12-03")).toBe(0);
    expect(daysSinceMixing("2026-12-05", "2026-12-03")).toBe(-2);
  });

  it("adds the limit to the mixing date", () => {
    expect(lastUsableDate("2026-12-03", 28)).toBe("2026-12-31");
    expect(lastUsableDate("2026-12-20", 28)).toBe("2027-01-17");
    expect(lastUsableDate("2028-02-01", 29)).toBe("2028-03-01");
  });

  it("rejects a malformed or impossible date", () => {
    expect(codeOf(() => daysSinceMixing("03/12/2026", "2026-12-03"))).toBe(
      "invalid-option:mixedOn",
    );
    expect(codeOf(() => daysSinceMixing("2026-12-03", "tomorrow"))).toBe(
      "invalid-option:today",
    );
    expect(codeOf(() => daysSinceMixing("2026-02-31", "2026-03-01"))).toBe(
      "invalid-option:mixedOn",
    );
    expect(codeOf(() => daysSinceMixing(20261203 as never, "2026-12-03"))).toBe(
      "invalid-option:mixedOn",
    );
    expect(codeOf(() => lastUsableDate("2026-13-01", 28))).toBe(
      "invalid-option:mixedOn",
    );
    expect(codeOf(() => lastUsableDate("2026-12-01", 0))).toBe("zero:shelfLife");
  });
});
