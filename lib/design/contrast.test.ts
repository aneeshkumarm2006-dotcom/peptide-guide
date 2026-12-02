import { describe, expect, it } from "vitest";
import {
  DESIGN_SYSTEM_COLOR_PAIRS,
  contrastRatio,
  parseHexColor,
  relativeLuminance,
} from "./contrast";

describe("WCAG AA contrast math", () => {
  it("computes canonical black-on-white contrast ratio as 21:1", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#FFFFFF")).toBe(1);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
  });

  it("supports 3-digit shorthand hex and rejects invalid strings", () => {
    expect(parseHexColor("#fff")).toEqual([255, 255, 255]);
    expect(() => parseHexColor("not-a-color")).toThrow();
  });
});

describe("V3 design system WCAG AA compliance", () => {
  for (const pair of DESIGN_SYSTEM_COLOR_PAIRS) {
    it(`${pair.name} (${pair.foreground} on ${pair.background}) meets >= ${pair.minRatio}:1`, () => {
      const ratio = contrastRatio(pair.foreground, pair.background);
      expect(
        ratio,
        `${pair.name} ratio was ${ratio.toFixed(2)}:1, expected >= ${pair.minRatio}:1`,
      ).toBeGreaterThanOrEqual(pair.minRatio);
    });
  }
});
