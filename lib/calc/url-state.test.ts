import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONVERTER_STATE,
  DEFAULT_DOSE_TO_UNITS_STATE,
  DEFAULT_RECONSTITUTION_STATE,
  cleanLabel,
  parseBlendState,
  parseConverterState,
  parseDoseToUnitsState,
  parseReconstitutionState,
  serializeBlendState,
  serializeConverterState,
  serializeDoseToUnitsState,
  serializeReconstitutionState,
  toQueryString,
  toSearchParams,
  type BlendState,
  type ConverterState,
  type DoseToUnitsState,
  type ReconstitutionState,
} from "./url-state";

function viaUrl(params: Record<string, string>): URLSearchParams {
  // A real trip through a query string, as a shared link would take.
  return new URLSearchParams(toQueryString(params));
}

describe("reconstitution URL state", () => {
  const full: ReconstitutionState = {
    vial: 5,
    vialUnit: "mg",
    water: 2,
    dose: 250,
    doseUnit: "mcg",
    syringe: "U-100",
    dosesPerWeek: 7,
  };

  it("leaves defaults out of the URL", () => {
    expect(serializeReconstitutionState(full)).toEqual({
      vial: "5",
      water: "2",
      dose: "250",
      freq: "7",
    });
    expect(toQueryString(serializeReconstitutionState(full))).toBe(
      "vial=5&water=2&dose=250&freq=7",
    );
  });

  it("round-trips a full state through a query string", () => {
    const { state, issues } = parseReconstitutionState(
      viaUrl(serializeReconstitutionState(full)),
    );
    expect(issues).toEqual([]);
    expect(state).toEqual(full);
  });

  it("round-trips every non-default option", () => {
    const state: ReconstitutionState = {
      vial: 5000,
      vialUnit: "iu",
      water: 5,
      dose: 0.25,
      doseUnit: "iu",
      syringe: "U-30",
      dosesPerWeek: 3.5,
      substance: "hcg",
    };
    const params = serializeReconstitutionState(state);
    expect(params).toEqual({
      vial: "5000",
      vu: "iu",
      water: "5",
      dose: "0.25",
      du: "iu",
      syr: "U-30",
      freq: "3.5",
      sub: "hcg",
    });
    expect(parseReconstitutionState(viaUrl(params)).state).toEqual(state);
  });

  it("round-trips tiny and awkward numbers without noise", () => {
    const state: ReconstitutionState = {
      ...DEFAULT_RECONSTITUTION_STATE,
      vial: 0.1 + 0.2,
      water: 1 / 3,
      dose: 1e-7,
    };
    const params = serializeReconstitutionState(state);
    expect(params.vial).toBe("0.3");
    expect(params.water).toBe("0.333333333333");
    expect(params.dose).toBe("1e-7");
    expect(parseReconstitutionState(viaUrl(params)).state.dose).toBe(1e-7);
  });

  it("returns defaults and no issues for an empty URL", () => {
    expect(parseReconstitutionState(new URLSearchParams())).toEqual({
      state: DEFAULT_RECONSTITUTION_STATE,
      issues: [],
    });
    expect(serializeReconstitutionState(DEFAULT_RECONSTITUTION_STATE)).toEqual({});
    expect(toQueryString({})).toBe("");
  });

  it("reads Next.js style search params, taking the first of repeated values", () => {
    const { state, issues } = parseReconstitutionState({
      vial: ["10", "20"],
      water: "2",
      dose: undefined,
      syr: ["U-50"],
      du: "",
    });
    expect(issues).toEqual([]);
    expect(state).toMatchObject({ vial: 10, water: 2, syringe: "U-50", doseUnit: "mcg" });
    expect(state.dose).toBeUndefined();
    expect(parseReconstitutionState({ vial: [] }).state.vial).toBeUndefined();
  });

  it("drops bad values, keeps good ones, and reports each problem", () => {
    const { state, issues } = parseReconstitutionState(
      new URLSearchParams({
        vial: "abc",
        water: "-2",
        dose: "0",
        freq: "1e999",
        syr: "U-40",
        du: "g",
        vu: "mcg",
        sub: "bpc157",
      }),
    );
    expect(state).toEqual({ ...DEFAULT_RECONSTITUTION_STATE });
    expect(issues.map((i) => `${i.param}:${i.reason}`)).toEqual([
      "vial:invalid-number",
      "vu:invalid-option",
      "water:invalid-number",
      "dose:invalid-number",
      "du:invalid-option",
      "syr:invalid-option",
      "freq:invalid-number",
      "sub:invalid-option",
    ]);
    expect(issues[0].value).toBe("abc");
  });

  it("rejects number formats that aren't plain decimals", () => {
    for (const bad of ["0x10", "Infinity", "NaN", "5,5", " 5", "5 ", "1e", "--5", "2000000000"]) {
      const { state, issues } = parseReconstitutionState({ vial: bad });
      expect(state.vial, bad).toBeUndefined();
      expect(issues).toHaveLength(1);
    }
    for (const good of ["5", "5.", ".5", "0.50", "1e3", "1E3", "2.5e-3"]) {
      expect(parseReconstitutionState({ vial: good }).state.vial, good).toBe(Number(good));
    }
  });

  it("skips blank, negative or non-finite numbers when writing", () => {
    expect(
      serializeReconstitutionState({
        ...DEFAULT_RECONSTITUTION_STATE,
        vial: Number.NaN,
        water: -1,
        dose: 0,
        dosesPerWeek: Number.POSITIVE_INFINITY,
      }),
    ).toEqual({});
  });
});

describe("dose-to-units URL state", () => {
  it("round-trips", () => {
    const state: DoseToUnitsState = {
      dose: 0.25,
      doseUnit: "mg",
      concentration: 2.5,
      concentrationUnit: "mg",
      syringe: "U-50",
      substance: "hgh",
    };
    const params = serializeDoseToUnitsState(state);
    expect(params).toEqual({ dose: "0.25", du: "mg", conc: "2.5", syr: "U-50", sub: "hgh" });
    expect(parseDoseToUnitsState(viaUrl(params))).toEqual({ state, issues: [] });
  });

  it("round-trips a non-default concentration unit and reports bad input", () => {
    const state: DoseToUnitsState = {
      ...DEFAULT_DOSE_TO_UNITS_STATE,
      dose: 100,
      concentration: 5000,
      concentrationUnit: "mcg",
    };
    const params = serializeDoseToUnitsState(state);
    expect(params.cu).toBe("mcg");
    expect(parseDoseToUnitsState(viaUrl(params)).state).toEqual(state);

    const bad = parseDoseToUnitsState({ dose: "x", conc: "y", cu: "z", du: "q", syr: "r", sub: "s" });
    expect(bad.state).toEqual({ ...DEFAULT_DOSE_TO_UNITS_STATE });
    expect(bad.issues).toHaveLength(6);
  });

  it("uses defaults for an empty URL", () => {
    expect(parseDoseToUnitsState({})).toEqual({ state: DEFAULT_DOSE_TO_UNITS_STATE, issues: [] });
    expect(serializeDoseToUnitsState(DEFAULT_DOSE_TO_UNITS_STATE)).toEqual({});
  });
});

describe("unit converter URL state", () => {
  it("round-trips", () => {
    const state: ConverterState = { value: 3, from: "iu", to: "mcg", substance: "insulin" };
    const params = serializeConverterState(state);
    expect(params).toEqual({ v: "3", from: "iu", to: "mcg", sub: "insulin" });
    expect(parseConverterState(viaUrl(params))).toEqual({ state, issues: [] });
  });

  it("omits the default direction and reports bad input", () => {
    expect(serializeConverterState({ ...DEFAULT_CONVERTER_STATE, value: 250 })).toEqual({ v: "250" });
    expect(parseConverterState({})).toEqual({ state: DEFAULT_CONVERTER_STATE, issues: [] });
    const bad = parseConverterState({ v: "-1", from: "g", to: "kg", sub: "nope" });
    expect(bad.state).toEqual({ ...DEFAULT_CONVERTER_STATE });
    expect(bad.issues.map((i) => i.param)).toEqual(["v", "from", "to", "sub"]);
  });
});

describe("blend URL state", () => {
  const full: BlendState = {
    peptides: [
      { label: "BPC-157", vialMg: 5 },
      { label: "TB-500", vialMg: 10 },
      { label: "Peptide (C)", vialMg: 2.5 },
    ],
    water: 2,
    anchorIndex: 1,
    dose: 500,
    doseUnit: "mcg",
    syringe: "U-50",
    dosesPerWeek: 7,
    substance: "hgh",
  };

  it("round-trips a full blend through a query string", () => {
    const params = serializeBlendState(full);
    expect(params).toEqual({
      pep: "5,10,2.5",
      names: "BPC-157,TB-500,Peptide (C)",
      water: "2",
      anchor: "1",
      dose: "500",
      syr: "U-50",
      freq: "7",
      sub: "hgh",
    });
    expect(parseBlendState(viaUrl(params))).toEqual({ state: full, issues: [] });
  });

  it("round-trips a dose unit that isn't the default", () => {
    const state: BlendState = { ...full, doseUnit: "mg", dose: 0.5 };
    expect(parseBlendState(viaUrl(serializeBlendState(state))).state).toEqual(state);
  });

  it("round-trips blank peptides and partial entries", () => {
    const blank: BlendState = {
      peptides: [{}, {}],
      anchorIndex: 0,
      doseUnit: "mcg",
      syringe: "U-100",
    };
    expect(serializeBlendState(blank)).toEqual({});
    expect(parseBlendState(new URLSearchParams())).toEqual({ state: blank, issues: [] });

    const partial: BlendState = {
      ...blank,
      peptides: [{ vialMg: 5 }, { label: "Only a name" }, {}],
    };
    const params = serializeBlendState(partial);
    expect(params).toEqual({ pep: "5,,", names: ",Only a name," });
    expect(parseBlendState(viaUrl(params)).state).toEqual(partial);

    const threeBlank: BlendState = { ...blank, peptides: [{}, {}, {}] };
    expect(serializeBlendState(threeBlank)).toEqual({ pep: ",," });
    expect(parseBlendState(viaUrl(serializeBlendState(threeBlank))).state).toEqual(threeBlank);

    const namesOnly: BlendState = { ...blank, peptides: [{ label: "A" }, { label: "B" }] };
    expect(parseBlendState(viaUrl(serializeBlendState(namesOnly))).state).toEqual(namesOnly);
  });

  it("pads to two peptides when the URL lists fewer", () => {
    expect(parseBlendState({ pep: "5" }).state.peptides).toEqual([{ vialMg: 5 }, {}]);
  });

  it("keeps the first four peptides and reports extra ones", () => {
    const fromMasses = parseBlendState({ pep: "1,2,3,4,5,6" });
    expect(fromMasses.state.peptides).toHaveLength(4);
    expect(fromMasses.issues).toEqual([{ param: "pep", value: "6", reason: "too-many-peptides" }]);
    const fromNames = parseBlendState({ pep: "1", names: "a,b,c,d,e" });
    expect(fromNames.state.peptides).toHaveLength(4);
    expect(fromNames.issues).toEqual([{ param: "names", value: "5", reason: "too-many-peptides" }]);
    const tooMany: BlendState = { ...full, peptides: Array.from({ length: 6 }, () => ({ vialMg: 1 })) };
    expect(serializeBlendState(tooMany).pep).toBe("1,1,1,1");
  });

  it("drops bad masses and anchors, and reports them", () => {
    const { state, issues } = parseBlendState({ pep: "5,abc,-2", anchor: "7", water: "x" });
    expect(state.peptides).toEqual([{ vialMg: 5 }, {}, {}]);
    expect(state.anchorIndex).toBe(0);
    expect(issues.map((i) => `${i.param}:${i.value}`)).toEqual([
      "pep:abc",
      "pep:-2",
      "anchor:7",
      "water:x",
    ]);
    expect(parseBlendState({ pep: "1,2", anchor: "-1" }).issues[0].param).toBe("anchor");
    expect(parseBlendState({ pep: "1,2", anchor: "1.5" }).issues[0].param).toBe("anchor");
    expect(parseBlendState({ pep: "1,2,3", anchor: "2" }).state.anchorIndex).toBe(2);
  });

  it("cleans labels the same way on the way in and out", () => {
    const { state } = parseBlendState({ names: "  Peptide<>, ,x" });
    expect(state.peptides[0].label).toBe("Peptide");
    expect(state.peptides[1].label).toBeUndefined();
    const long = "x".repeat(60);
    expect(cleanLabel(long)).toHaveLength(40);
    const serialized = serializeBlendState({ ...full, peptides: [{ label: `a, b${"!".repeat(3)}` }, {}] });
    expect(serialized.names).toBe("a b,");
  });
});

describe("cleanLabel and query helpers", () => {
  it("cleans labels", () => {
    expect(cleanLabel(undefined)).toBeUndefined();
    expect(cleanLabel("   ")).toBeUndefined();
    expect(cleanLabel("<>!")).toBeUndefined();
    expect(cleanLabel("  CJC-1295 (no DAC)  ")).toBe("CJC-1295 (no DAC)");
    expect(cleanLabel("a,b")).toBe("ab");
    expect(cleanLabel(`${"x".repeat(39)}   yyy`)).toBe("x".repeat(39));
    expect(cleanLabel("GHK-Cu")).toBe("GHK-Cu");
  });

  it("builds search params and query strings", () => {
    const params = { vial: "5", dose: "250" };
    expect(toSearchParams(params).get("dose")).toBe("250");
    expect(toQueryString({ names: "A B,C" })).toBe("names=A+B%2CC");
  });
});
