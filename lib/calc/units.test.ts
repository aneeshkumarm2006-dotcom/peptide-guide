import { describe, expect, it } from "vitest";
import { CalcInputError } from "./errors";
import {
  IU_SUBSTANCES,
  IU_SUBSTANCE_IDS,
  convertUnits,
  getIuSubstance,
  resolveBasis,
  toMcg,
  type AmountUnit,
  type IuSubstanceId,
} from "./units";

function convert(
  value: number,
  from: AmountUnit,
  to: AmountUnit,
  substance?: IuSubstanceId,
) {
  return convertUnits({ value, from, to, substance });
}

describe("IU factor table", () => {
  it("has a primary-source citation for every substance", () => {
    for (const id of IU_SUBSTANCE_IDS) {
      const entry = getIuSubstance(id);
      expect(entry.id).toBe(id);
      expect(entry.citations.length).toBeGreaterThan(0);
      for (const citation of entry.citations) {
        expect(citation.url).toMatch(/^https:\/\/www\.nibsc\.org\/documents\/ifu\/[\d-]+\.pdf$/);
        expect(citation.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(citation.supports.length).toBeGreaterThan(20);
        expect(citation.title.length).toBeGreaterThan(20);
      }
    }
  });

  it("only gives a factor to substances that have a verified one", () => {
    expect(IU_SUBSTANCES.hgh.conversion).toEqual({ type: "iu-per-mg", value: 3 });
    expect(IU_SUBSTANCES.insulin.conversion).toEqual({
      type: "mg-per-iu",
      value: 0.0347,
    });
    expect(IU_SUBSTANCES.hcg.conversion).toBeNull();
    expect(IU_SUBSTANCES.other.conversion).toBeNull();
    for (const id of IU_SUBSTANCE_IDS) {
      const entry = IU_SUBSTANCES[id];
      expect(entry.kind === "fixed").toBe(entry.conversion !== null);
      expect(entry.factorText === null).toBe(entry.conversion === null);
    }
  });
});

describe("convertUnits: mass to mass", () => {
  // Hand-worked: 250 mcg ÷ 1,000 = 0.25 mg. 0.25 mg × 1,000 = 250 mcg.
  it("converts mcg and mg exactly", () => {
    expect(convert(250, "mcg", "mg")).toMatchObject({
      status: "ok",
      value: 0.25,
      notes: ["1 mg = 1,000 mcg."],
    });
    expect(convert(0.25, "mg", "mcg").value).toBe(250);
    expect(convert(5, "mg", "mcg").value).toBe(5000);
  });

  it("returns clean numbers, not floating-point noise", () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    // 0.30000000000000004 mg × 1,000 would otherwise print as 300.00000000000006.
    expect(convert(0.1 + 0.2, "mg", "mcg").value).toBe(300);
    expect(convert(0.7, "mg", "mcg").value).toBe(700);
    expect(convert(1, "mcg", "mg").value).toBe(0.001);
  });

  it("returns the same value when both units match, for any substance", () => {
    expect(convert(7, "mg", "mg")).toMatchObject({ status: "ok", value: 7, notes: [] });
    expect(convert(7, "iu", "iu", "other")).toMatchObject({ status: "ok", value: 7 });
    expect(convert(7, "iu", "iu", "hcg").value).toBe(7);
  });

  it("ignores the substance when no IU is involved", () => {
    const result = convert(1000, "mcg", "mg", "hcg");
    expect(result.value).toBe(1);
    expect(result.substance).toBe("hcg");
  });
});

describe("convertUnits: HGH, 1 mg = 3 IU", () => {
  // Hand-worked: 1 mg × 3 IU/mg = 3 IU. 6 IU ÷ 3 IU/mg = 2 mg.
  // 1 IU = 1/3 mg = 333.333 mcg.
  it("converts mg to IU and back", () => {
    expect(convert(1, "mg", "iu", "hgh")).toMatchObject({
      status: "ok",
      value: 3,
      factorText: "1 mg = 3 IU",
    });
    expect(convert(6, "iu", "mg", "hgh").value).toBe(2);
    expect(convert(6, "iu", "mg", "hgh").citations[0].url).toContain("98-574");
  });

  it("converts through mcg", () => {
    expect(convert(500, "mcg", "iu", "hgh").value).toBe(1.5);
    expect(convert(3, "iu", "mcg", "hgh").value).toBe(1000);
    expect(convert(1, "iu", "mcg", "hgh").value).toBe(333.333);
  });
});

describe("convertUnits: human insulin, 1 IU = 0.0347 mg", () => {
  // Hand-worked: 100 IU × 0.0347 mg/IU = 3.47 mg. 1 mg ÷ 0.0347 = 28.8184 IU.
  it("converts IU to mass", () => {
    expect(convert(1, "iu", "mg", "insulin").value).toBe(0.0347);
    expect(convert(100, "iu", "mg", "insulin").value).toBe(3.47);
    expect(convert(1, "iu", "mcg", "insulin").value).toBe(34.7);
  });

  it("converts mass to IU", () => {
    expect(convert(0.0347, "mg", "iu", "insulin").value).toBe(1);
    expect(convert(1, "mg", "iu", "insulin").value).toBe(28.8184);
    expect(convert(34.7, "mcg", "iu", "insulin").value).toBe(1);
  });

  it("cites both WHO insulin standards", () => {
    const urls = convert(1, "iu", "mg", "insulin").citations.map((c) => c.url);
    expect(urls).toEqual([
      "https://www.nibsc.org/documents/ifu/11-212.pdf",
      "https://www.nibsc.org/documents/ifu/83-500.pdf",
    ]);
  });
});

describe("convertUnits: where IU has no mass factor", () => {
  it("shows a note instead of a number for hCG", () => {
    for (const [from, to] of [
      ["iu", "mg"],
      ["iu", "mcg"],
      ["mg", "iu"],
      ["mcg", "iu"],
    ] as const) {
      const result = convert(5000, from, to, "hcg");
      expect(result.status).toBe("no-fixed-conversion");
      expect(result.value).toBeNull();
      expect(result.factorText).toBeNull();
      expect(result.notes[0]).toContain("no fixed conversion");
      expect(result.citations[0].url).toContain("07-364");
    }
  });

  it("says IU doesn't apply for other substances, or when none is chosen", () => {
    for (const substance of ["other", undefined] as const) {
      const result = convert(100, "iu", "mcg", substance);
      expect(result.status).toBe("iu-not-applicable");
      expect(result.value).toBeNull();
      expect(result.substance).toBe("other");
      expect(result.notes[0]).toContain("IU doesn't apply");
    }
    expect(convert(100, "mg", "iu").status).toBe("iu-not-applicable");
  });
});

describe("convertUnits: bad input", () => {
  const code = (run: () => unknown): string | undefined => {
    try {
      run();
    } catch (error) {
      return error instanceof CalcInputError ? error.code : "other error";
    }
    return undefined;
  };

  it("rejects zero, negative, NaN and absurd amounts", () => {
    expect(code(() => convert(0, "mg", "mcg"))).toBe("zero");
    expect(code(() => convert(-5, "mg", "mcg"))).toBe("negative");
    expect(code(() => convert(Number.NaN, "mg", "mcg"))).toBe("not-a-number");
    expect(code(() => convert(1e10, "mg", "mcg"))).toBe("too-large");
    expect(code(() => convert(1e-9, "mg", "mcg"))).toBe("too-small");
  });

  it("rejects unknown units and substances", () => {
    expect(code(() => convert(1, "g" as AmountUnit, "mg"))).toBe("invalid-option");
    expect(code(() => convert(1, "mg", "ng" as AmountUnit))).toBe("invalid-option");
    expect(code(() => convert(1, "iu", "mg", "bpc157" as IuSubstanceId))).toBe(
      "invalid-option",
    );
  });
});

describe("resolveBasis and toMcg", () => {
  it("keeps all-IU amounts in IU, with no conversion needed", () => {
    expect(
      resolveBasis(
        [
          { value: 5000, unit: "iu" },
          { value: 250, unit: "iu" },
        ],
        "hcg",
      ),
    ).toEqual({ basis: "iu", values: [5000, 250] });
  });

  it("converts everything to mcg when any amount is mass", () => {
    expect(
      resolveBasis(
        [
          { value: 5, unit: "mg" },
          { value: 250, unit: "mcg" },
        ],
        undefined,
      ),
    ).toEqual({ basis: "mass", values: [5000, 250] });
    expect(
      resolveBasis(
        [
          { value: 5, unit: "mg" },
          { value: 3, unit: "iu" },
        ],
        "hgh",
      ),
    ).toEqual({ basis: "mass", values: [5000, 1000] });
  });

  it("refuses to mix IU with mass without a usable factor", () => {
    const mixed = [
      { value: 5, unit: "mg" as const },
      { value: 3, unit: "iu" as const },
    ];
    expect(() => resolveBasis(mixed, undefined)).toThrowError(
      expect.objectContaining({ code: "iu-not-convertible", field: "substance" }),
    );
    expect(() => resolveBasis(mixed, "other")).toThrow(/without a substance/);
    expect(() => resolveBasis(mixed, "hcg")).toThrow(/no fixed conversion/);
  });

  it("converts single amounts with toMcg", () => {
    expect(toMcg({ value: 2, unit: "mg" }, undefined)).toBe(2000);
    expect(toMcg({ value: 7, unit: "mcg" }, undefined)).toBe(7);
    expect(toMcg({ value: 1, unit: "iu" }, "insulin")).toBeCloseTo(34.7, 10);
  });
});
