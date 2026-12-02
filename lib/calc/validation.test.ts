import { describe, expect, it } from "vitest";
import { CalcInputError, attempt } from "./errors";
import {
  LIMITS,
  requireFinite,
  requireIntegerInRange,
  requireOption,
  requirePositive,
} from "./validation";

function codeOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof CalcInputError) return error.code;
    throw error;
  }
  return "no error";
}

describe("requireFinite", () => {
  it("passes real numbers through, including zero and negatives", () => {
    expect(requireFinite(0, "dose")).toBe(0);
    expect(requireFinite(-3, "dose")).toBe(-3);
    expect(requireFinite(2.5, "dose")).toBe(2.5);
  });

  it("rejects NaN, Infinity, strings and missing values", () => {
    for (const bad of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      "5",
      undefined,
      null,
    ]) {
      expect(codeOf(() => requireFinite(bad, "dose"))).toBe("not-a-number");
    }
  });
});

describe("requirePositive", () => {
  const limits = LIMITS.vialMg;

  it("accepts values inside the limits, bounds included", () => {
    expect(requirePositive(5, "vial", limits, "mg")).toBe(5);
    expect(requirePositive(limits.min, "vial", limits, "mg")).toBe(limits.min);
    expect(requirePositive(limits.max, "vial", limits, "mg")).toBe(limits.max);
  });

  it("gives a typed error for each kind of bad value", () => {
    expect(codeOf(() => requirePositive(0, "vial", limits, "mg"))).toBe("zero");
    expect(codeOf(() => requirePositive(-1, "vial", limits, "mg"))).toBe(
      "negative",
    );
    expect(codeOf(() => requirePositive(Number.NaN, "vial", limits, "mg"))).toBe(
      "not-a-number",
    );
    expect(codeOf(() => requirePositive(0.0001, "vial", limits, "mg"))).toBe(
      "too-small",
    );
    expect(codeOf(() => requirePositive(1001, "vial", limits, "mg"))).toBe(
      "too-large",
    );
  });

  it("carries the field and a readable message", () => {
    const result = attempt(() => requirePositive(0, "water", LIMITS.waterMl, "mL"));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.field).toBe("water");
      expect(result.error.message).toBe("Water volume can't be zero.");
      expect(result.error.name).toBe("CalcInputError");
    }
    const big = attempt(() => requirePositive(5000, "vial", limits, "mg"));
    expect(big.ok ? "" : big.error.message).toBe(
      "Vial size is too large to be realistic (maximum 1,000 mg).",
    );
    const small = attempt(() => requirePositive(0.0001, "vial", limits, "mg"));
    expect(small.ok ? "" : small.error.message).toBe(
      "Vial size is too small to be realistic (minimum 0.001 mg).",
    );
  });
});

describe("requireOption", () => {
  it("accepts listed options only", () => {
    expect(requireOption("U-50", ["U-100", "U-50"] as const, "syringe")).toBe(
      "U-50",
    );
    expect(codeOf(() => requireOption("U-40", ["U-100"] as const, "syringe"))).toBe(
      "invalid-option",
    );
    expect(codeOf(() => requireOption(undefined, ["U-100"] as const, "syringe"))).toBe(
      "invalid-option",
    );
  });
});

describe("requireIntegerInRange", () => {
  it("accepts whole numbers in range", () => {
    expect(requireIntegerInRange(0, "anchor", 0, 3)).toBe(0);
    expect(requireIntegerInRange(3, "anchor", 0, 3)).toBe(3);
  });

  it("rejects fractions, out-of-range values and non-numbers", () => {
    expect(codeOf(() => requireIntegerInRange(1.5, "anchor", 0, 3))).toBe(
      "invalid-option",
    );
    expect(codeOf(() => requireIntegerInRange(-1, "anchor", 0, 3))).toBe(
      "invalid-option",
    );
    expect(codeOf(() => requireIntegerInRange(4, "anchor", 0, 3))).toBe(
      "invalid-option",
    );
    expect(codeOf(() => requireIntegerInRange("1", "anchor", 0, 3))).toBe(
      "not-a-number",
    );
  });
});

describe("attempt", () => {
  it("wraps a value or a typed error", () => {
    expect(attempt(() => 5)).toEqual({ ok: true, value: 5 });
    const failed = attempt(() => requireFinite(Number.NaN, "dose"));
    expect(failed.ok).toBe(false);
  });

  it("rethrows anything that isn't a calculator input error", () => {
    expect(() =>
      attempt(() => {
        throw new TypeError("a real bug");
      }),
    ).toThrow(TypeError);
  });
});
