import { describe, expect, it } from "vitest";
import {
  SYRINGE_SPECS,
  formatMl,
  formatUnits,
  getSyringeFillState,
  getSyringeSpec,
  getSyringeTicks,
} from "./syringe";

describe("syringe tick geometry", () => {
  it("defines real capacities for U-100, U-50, and U-30 syringes", () => {
    expect(SYRINGE_SPECS["U-100"]).toMatchObject({
      capacityUnits: 100,
      capacityMl: 1.0,
      minorStep: 2,
      majorStep: 10,
    });
    expect(SYRINGE_SPECS["U-50"]).toMatchObject({
      capacityUnits: 50,
      capacityMl: 0.5,
      minorStep: 1,
      mediumStep: 5,
      majorStep: 10,
    });
    expect(SYRINGE_SPECS["U-30"]).toMatchObject({
      capacityUnits: 30,
      capacityMl: 0.3,
      minorStep: 1,
      majorStep: 5,
    });
  });

  it("generates 51 ticks (0..100 step 2) with major labels every 10 units for U-100", () => {
    const ticks = getSyringeTicks("U-100");
    expect(ticks).toHaveLength(51);
    expect(ticks[0]).toEqual({ unit: 0, kind: "major", ratio: 0, label: undefined });
    expect(ticks[50]).toEqual({ unit: 100, kind: "major", ratio: 1, label: "100" });

    const labelled = ticks.filter((t) => t.label !== undefined).map((t) => t.label);
    expect(labelled).toEqual([
      "10",
      "20",
      "30",
      "40",
      "50",
      "60",
      "70",
      "80",
      "90",
      "100",
    ]);
    expect(ticks.find((t) => t.unit === 12)?.kind).toBe("minor");
  });

  it("generates 51 ticks (0..50 step 1) with medium 5-unit ticks and major 10-unit labels for U-50", () => {
    const ticks = getSyringeTicks("U-50");
    expect(ticks).toHaveLength(51);
    expect(ticks.find((t) => t.unit === 5)).toMatchObject({
      kind: "medium",
      ratio: 0.1,
      label: undefined,
    });
    expect(ticks.find((t) => t.unit === 25)).toMatchObject({
      kind: "medium",
      ratio: 0.5,
      label: undefined,
    });

    const labelled = ticks.filter((t) => t.label !== undefined).map((t) => t.label);
    expect(labelled).toEqual(["10", "20", "30", "40", "50"]);
  });

  it("generates 31 ticks (0..30 step 1) with major 5-unit labels for U-30", () => {
    const ticks = getSyringeTicks("U-30");
    expect(ticks).toHaveLength(31);
    const labelled = ticks.filter((t) => t.label !== undefined).map((t) => t.label);
    expect(labelled).toEqual(["5", "10", "15", "20", "25", "30"]);
    expect(ticks.find((t) => t.unit === 15)?.ratio).toBeCloseTo(0.5, 6);
  });
});

describe("syringe fill state & edge cases", () => {
  it("calculates fill ratio and mL volume accurately for standard draws", () => {
    const u100 = getSyringeFillState("U-100", 25);
    expect(u100.fillRatio).toBeCloseTo(0.25, 6);
    expect(u100.volumeMl).toBeCloseTo(0.25, 6);
    expect(u100.isLowVolume).toBe(false);
    expect(u100.isOverCapacity).toBe(false);
    expect(u100.accessibleLabel).toContain("25 units");
    expect(u100.accessibleLabel).toContain("0.25 mL");

    const u30 = getSyringeFillState("U-30", 15);
    expect(u30.fillRatio).toBeCloseTo(0.5, 6);
    expect(u30.volumeMl).toBeCloseTo(0.15, 6);
  });

  it("flags low volumes under 2 units (> 0)", () => {
    const low = getSyringeFillState("U-50", 1.5);
    expect(low.isLowVolume).toBe(true);
    expect(low.isOverCapacity).toBe(false);
    expect(low.clampedUnits).toBe(1.5);

    const exactTwo = getSyringeFillState("U-50", 2);
    expect(exactTwo.isLowVolume).toBe(false);

    const zero = getSyringeFillState("U-50", 0);
    expect(zero.isLowVolume).toBe(false);
    expect(zero.fillRatio).toBe(0);
  });

  it("clamps fillRatio at 1 and flags over-capacity draws", () => {
    const over = getSyringeFillState("U-30", 42);
    expect(over.isOverCapacity).toBe(true);
    expect(over.clampedUnits).toBe(30);
    expect(over.fillRatio).toBe(1);
    expect(over.volumeMl).toBeCloseTo(0.42, 6);
    expect(over.drawnVolumeMl).toBeCloseTo(0.3, 6);
    expect(over.accessibleLabel).toContain("exceeds barrel capacity");
  });

  it("handles negative or non-finite values safely", () => {
    const neg = getSyringeFillState("U-100", -5);
    expect(neg.isInvalid).toBe(true);
    expect(neg.clampedUnits).toBe(0);
    expect(neg.fillRatio).toBe(0);

    const nan = getSyringeFillState("U-100", Number.NaN);
    expect(nan.isInvalid).toBe(true);
    expect(nan.clampedUnits).toBe(0);
  });

  it("formats units and mL cleanly", () => {
    expect(formatUnits(10)).toBe("10");
    expect(formatUnits(12.5)).toBe("12.5");
    expect(formatMl(0)).toBe("0 mL");
    expect(formatMl(0.25)).toBe("0.25 mL");
    expect(formatMl(1)).toBe("1 mL");
  });
});

describe("syringe helpers", () => {
  it("looks up a spec by type", () => {
    expect(getSyringeSpec("U-50")).toBe(SYRINGE_SPECS["U-50"]);
  });

  it("formats non-finite values as zero", () => {
    expect(formatUnits(Number.NaN)).toBe("0");
    expect(formatUnits(Number.POSITIVE_INFINITY)).toBe("0");
    expect(formatMl(Number.NaN)).toBe("0 mL");
    expect(formatMl(-1)).toBe("0 mL");
  });
});
