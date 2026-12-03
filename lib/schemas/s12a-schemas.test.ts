import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { MAX_BLEND_PEPTIDES, MIN_BLEND_PEPTIDES } from "@/lib/calc";
import { BlendModel, PeptideModel } from "@/lib/models/index";
import {
  BLEND_MAX_COMPONENTS,
  BLEND_MIN_COMPONENTS,
  blendSchema,
  blendSeedSchema,
  peptideSchema,
  peptideSeedSchema,
} from "@/lib/schemas/index";

const base = {
  name: "BPC-157",
  slug: "bpc-157",
  category: "Healing & recovery",
  summary: "Summary.",
  mechanism: "Mechanism.",
  body: "## Overview\n\nBody.",
  evidenceGrade: "C" as const,
  routes: ["Subcutaneous injection"],
  halfLife: "Short.",
  storageDry: "Cold.",
  storageMixed: "Cold.",
  wadaStatus: "Prohibited",
  legalStatus: "research-only" as const,
};

describe("peptide schema: cost, tool data and per-vial fields", () => {
  it("defaults the new fields to empty", () => {
    const parsed = peptideSchema.parse(base);
    expect(parsed.halfLifeData).toBeNull();
    expect(parsed.mixedShelfLife).toEqual([]);
    expect(parsed.perVialNotes).toEqual([]);
    expect(parsed.costNotes).toBeUndefined();
  });

  it("accepts cited half-life and storage data, and price-range sources", () => {
    const parsed = peptideSeedSchema.parse({
      ...base,
      priceRanges: [
        {
          channel: "List",
          lowUsd: 1,
          highUsd: 2,
          unit: "per month",
          sourceLabel: "NADAC survey",
          sourceUrl: "https://www.cms.gov/example",
        },
      ],
      priceCheckedDate: "2026-12-03",
      halfLifeData: { hours: 168, citation: "Label" },
      mixedShelfLife: [{ condition: "Fridge", days: 28, citation: "Label" }],
      perVialNotes: [{ vialMg: 5 }],
    });
    expect(parsed.priceRanges[0]?.sourceLabel).toBe("NADAC survey");
    expect(parsed.halfLifeData?.hours).toBe(168);
    expect(parsed.mixedShelfLife[0]?.days).toBe(28);
    expect(parsed.perVialNotes[0]).toMatchObject({
      vialMg: 5,
      notes: "",
      status: "draft",
    });
  });

  it("rejects a half-life or storage limit with no source, or a bad number", () => {
    expect(
      peptideSchema.safeParse({ ...base, halfLifeData: { hours: 24, citation: "" } })
        .success,
    ).toBe(false);
    expect(
      peptideSchema.safeParse({ ...base, halfLifeData: { hours: 0, citation: "x" } })
        .success,
    ).toBe(false);
    expect(
      peptideSchema.safeParse({
        ...base,
        mixedShelfLife: [{ condition: "Fridge", days: 99999, citation: "x" }],
      }).success,
    ).toBe(false);
  });

  it("rejects two per-vial entries for the same vial size", () => {
    const result = peptideSchema.safeParse({
      ...base,
      perVialNotes: [
        { vialMg: 5, notes: "a" },
        { vialMg: 10, notes: "b" },
        { vialMg: 5, notes: "c" },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["perVialNotes", 2, "vialMg"]);
    }
  });

  it("validates through the Mongoose model too", async () => {
    const parsed = peptideSchema.parse({
      ...base,
      halfLifeData: { hours: 168, citation: "Label" },
      mixedShelfLife: [{ condition: "Fridge", days: 28, citation: "Label" }],
      perVialNotes: [{ vialMg: 5, notes: "Words", status: "published" }],
      costNotes: "## Prices\n\nText.",
    });
    await expect(new PeptideModel(parsed).validate()).resolves.toBeUndefined();
    const doc = new PeptideModel({
      ...parsed,
      perVialNotes: [{ vialMg: 5, status: "nonsense" }],
    });
    await expect(doc.validate()).rejects.toThrow();
  });
});

describe("blend schema: 2 to 4 components, combination evidence", () => {
  const id = () => new mongoose.Types.ObjectId().toHexString();
  const blend = (count: number) => ({
    name: "Blend",
    slug: "blend",
    summary: "Summary.",
    notes: "## Notes\n\nText.",
    components: Array.from({ length: count }, () => ({ peptide: id(), mg: 5 })),
  });

  it("keeps the schema limits in step with the blend maths", () => {
    expect(BLEND_MIN_COMPONENTS).toBe(MIN_BLEND_PEPTIDES);
    expect(BLEND_MAX_COMPONENTS).toBe(MAX_BLEND_PEPTIDES);
  });

  it("accepts 2 to 4 components and rejects 1 and 5", () => {
    expect(blendSchema.safeParse(blend(1)).success).toBe(false);
    expect(blendSchema.safeParse(blend(2)).success).toBe(true);
    expect(blendSchema.safeParse(blend(4)).success).toBe(true);
    expect(blendSchema.safeParse(blend(5)).success).toBe(false);
  });

  it("defaults the evidence studies to none", () => {
    const parsed = blendSchema.parse(blend(2));
    expect(parsed.studies).toEqual([]);
    expect(parsed.combinationEvidence).toBeUndefined();
    const seed = blendSeedSchema.parse({
      ...blend(2),
      components: [
        { peptide: "bpc-157", mg: 5 },
        { peptide: "tb-500", mg: 5 },
      ],
      studies: ["some-study"],
    });
    expect(seed.studies).toEqual(["some-study"]);
  });

  it("validates the component count through the Mongoose model", async () => {
    const ok = new BlendModel({ ...blendSchema.parse(blend(3)), status: "draft" });
    await expect(ok.validate()).resolves.toBeUndefined();
    const tooMany = new BlendModel({ ...blendSchema.parse(blend(4)) });
    tooMany.components.push(tooMany.components[0]!);
    await expect(tooMany.validate()).rejects.toThrow();
  });
});
