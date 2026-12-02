import { describe, expect, it } from "vitest";
import { CalcInputError } from "./errors";
import { ceilTo, floorTo, roundSig, roundTo, roundToStep } from "./rounding";

describe("roundTo", () => {
  it("rounds half away from zero at the stated precision", () => {
    expect(roundTo(1.005, 2)).toBe(1.01); // Math.round(1.005 * 100) / 100 gives 1
    expect(roundTo(2.5, 0)).toBe(3);
    expect(roundTo(-2.5, 0)).toBe(-3);
    expect(roundTo(-1.005, 2)).toBe(-1.01);
    expect(roundTo(7.333333, 2)).toBe(7.33);
    expect(roundTo(123.456, 0)).toBe(123);
  });

  it("removes floating-point noise", () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(roundTo(0.1 + 0.2, 10)).toBe(0.3);
    expect(roundTo(1.1 * 3, 6)).toBe(3.3);
    expect(roundTo(0.57 * 100, 6)).toBe(57);
  });

  it("never returns negative zero", () => {
    expect(Object.is(roundTo(-0.0001, 2), 0)).toBe(true);
    expect(Object.is(roundTo(0, 2), 0)).toBe(true);
  });

  it("handles values that print in exponent notation", () => {
    expect(roundTo(1e-7, 10)).toBe(1e-7);
    expect(roundTo(1.5e-7, 7)).toBe(2e-7);
    expect(roundTo(1.25e21, 2)).toBe(1.25e21);
  });

  it("rejects non-finite values and unusable precision", () => {
    expect(() => roundTo(Number.NaN, 2)).toThrow(CalcInputError);
    expect(() => roundTo(Number.POSITIVE_INFINITY, 2)).toThrow(CalcInputError);
    for (const decimals of [-1, 1.5, 11, Number.NaN]) {
      expect(() => roundTo(1, decimals)).toThrowError(
        expect.objectContaining({ code: "invalid-precision" }),
      );
    }
  });
});

describe("roundSig", () => {
  it("keeps the stated number of significant figures", () => {
    expect(roundSig(1 / 3, 4)).toBe(0.3333);
    expect(roundSig(1234.5678, 4)).toBe(1235);
    expect(roundSig(0.000123456789, 3)).toBe(0.000123);
    expect(roundSig(0.1 + 0.2, 6)).toBe(0.3);
  });

  it("never returns negative zero", () => {
    expect(Object.is(roundSig(-0, 3), 0)).toBe(true);
  });

  it("rejects bad input", () => {
    expect(() => roundSig(Number.NaN, 3)).toThrow(CalcInputError);
    for (const digits of [0, 16, 2.5]) {
      expect(() => roundSig(1, digits)).toThrowError(
        expect.objectContaining({ code: "invalid-precision" }),
      );
    }
  });
});

describe("floorTo and ceilTo", () => {
  it("ignores float noise that would drop a whole dose", () => {
    expect(Math.floor(49.99999999999999)).toBe(49);
    expect(floorTo(49.99999999999999)).toBe(50);
    expect(ceilTo(50.00000000000001)).toBe(50);
  });

  it("still floors and ceils real fractions", () => {
    expect(floorTo(49.9)).toBe(49);
    expect(ceilTo(1.0001)).toBe(2);
    expect(floorTo(2.678, 2)).toBe(2.67);
    expect(ceilTo(2.671, 2)).toBe(2.68);
  });

  it("never returns negative zero", () => {
    expect(Object.is(floorTo(-0.0000000001), 0)).toBe(true);
    expect(Object.is(ceilTo(-0.5), 0)).toBe(true);
  });

  it("rejects bad input", () => {
    expect(() => floorTo(Number.NaN)).toThrow(CalcInputError);
    expect(() => ceilTo(Number.NaN)).toThrow(CalcInputError);
    expect(() => floorTo(1, 11)).toThrow(CalcInputError);
    expect(() => ceilTo(1, -1)).toThrow(CalcInputError);
  });
});

describe("roundToStep", () => {
  it("rounds to the nearest half unit or whole unit", () => {
    expect(roundToStep(3.3333, 0.5)).toBe(3.5);
    expect(roundToStep(3.2, 0.5)).toBe(3);
    expect(roundToStep(3.75, 0.5)).toBe(4);
    expect(roundToStep(116.6667, 0.5)).toBe(116.5);
    expect(roundToStep(7.4, 1)).toBe(7);
    expect(roundToStep(0.3, 0.1)).toBe(0.3);
  });

  it("rejects bad input", () => {
    expect(() => roundToStep(Number.NaN, 0.5)).toThrow(CalcInputError);
    for (const step of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => roundToStep(1, step)).toThrowError(
        expect.objectContaining({ code: "invalid-precision" }),
      );
    }
  });
});
