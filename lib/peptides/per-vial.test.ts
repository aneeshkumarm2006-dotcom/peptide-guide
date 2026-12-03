import { describe, expect, it } from "vitest";
import { PER_VIAL_MIN_WORDS } from "@/lib/admin/config";
import {
  PER_VIAL_DEFAULT_DOSE_MCG,
  PER_VIAL_DEFAULT_SYRINGE,
  PER_VIAL_DEFAULT_WATER_ML,
  formatVialMg,
  isPerVialPublishable,
  listPerVialPages,
  perVialCalculatorDefaults,
  perVialHref,
  perVialSlug,
  perVialTitle,
} from "@/lib/peptides/per-vial";
import type { PerVialNote } from "@/lib/schemas/index";

function words(count: number): string {
  return Array.from({ length: count }, (_, i) => `word${i + 1}`).join(" ");
}

function note(overrides: Partial<PerVialNote> = {}): PerVialNote {
  return {
    vialMg: 5,
    notes: words(PER_VIAL_MIN_WORDS),
    status: "published",
    ...overrides,
  };
}

describe("per-vial slugs", () => {
  it("formats whole and decimal vial sizes without dots", () => {
    expect(formatVialMg(5)).toBe("5");
    expect(formatVialMg(2.5)).toBe("2-5");
    expect(perVialSlug("bpc-157", 10)).toBe("bpc-157-10");
    expect(perVialSlug("ghk-cu", 0.5)).toBe("ghk-cu-0-5");
    expect(perVialHref("bpc-157", 5)).toBe(
      "/tools/reconstitution-calculator/bpc-157-5",
    );
    expect(perVialTitle("BPC-157", 5)).toBe(
      "BPC-157 5 mg vial: reconstitution maths",
    );
  });
});

describe("isPerVialPublishable", () => {
  it("needs the published status and the minimum word count", () => {
    expect(isPerVialPublishable(note())).toBe(true);
    expect(isPerVialPublishable(note({ notes: words(PER_VIAL_MIN_WORDS - 1) }))).toBe(
      false,
    );
    expect(isPerVialPublishable(note({ status: "draft" }))).toBe(false);
    expect(isPerVialPublishable(note({ notes: "" }))).toBe(false);
  });
});

describe("perVialCalculatorDefaults", () => {
  const preset = {
    vialMg: 10,
    waterMl: 3,
    targetDoseMcg: 500,
    syringeType: "U-50" as const,
  };

  it("prefers the entry, then the preset, then the starter figures", () => {
    expect(
      perVialCalculatorDefaults(
        { reconstitutionPreset: preset },
        note({ waterMl: 1, targetDoseMcg: 100, syringeType: "U-30" }),
      ),
    ).toEqual({ vialMg: 5, waterMl: 1, targetDoseMcg: 100, syringeType: "U-30" });

    expect(
      perVialCalculatorDefaults({ reconstitutionPreset: preset }, note()),
    ).toEqual({ vialMg: 5, waterMl: 3, targetDoseMcg: 500, syringeType: "U-50" });

    expect(
      perVialCalculatorDefaults({ reconstitutionPreset: null }, note()),
    ).toEqual({
      vialMg: 5,
      waterMl: PER_VIAL_DEFAULT_WATER_ML,
      targetDoseMcg: PER_VIAL_DEFAULT_DOSE_MCG,
      syringeType: PER_VIAL_DEFAULT_SYRINGE,
    });
  });
});

describe("listPerVialPages", () => {
  const peptide = (
    slug: string,
    name: string,
    notes: PerVialNote[],
  ) => ({
    slug,
    name,
    legalStatus: "research-only" as const,
    perVialNotes: notes,
  });

  it("lists only publishable entries, sorted by name then size", () => {
    const pages = listPerVialPages([
      peptide("tb-500", "TB-500", [note({ vialMg: 5 })]),
      peptide("bpc-157", "BPC-157", [
        note({ vialMg: 10 }),
        note({ vialMg: 5 }),
        note({ vialMg: 2, status: "draft" }),
        note({ vialMg: 1, notes: "too short" }),
      ]),
    ]);
    expect(pages.map((page) => page.slug)).toEqual([
      "bpc-157-5",
      "bpc-157-10",
      "tb-500-5",
    ]);
    expect(pages[0]).toEqual({
      slug: "bpc-157-5",
      peptideSlug: "bpc-157",
      peptideName: "BPC-157",
      legalStatus: "research-only",
      vialMg: 5,
    });
  });

  it("keeps only the first page when two entries produce the same slug", () => {
    const pages = listPerVialPages([
      peptide("x", "X", [note({ vialMg: 2 })]),
      peptide("x-2", "X two", [note({ vialMg: 5 })]),
      peptide("x", "X again", [note({ vialMg: 2 })]),
    ]);
    expect(pages.map((page) => page.slug)).toEqual(["x-2", "x-2-5"]);
  });

  it("returns nothing for peptides with no entries", () => {
    expect(listPerVialPages([peptide("a", "A", [])])).toEqual([]);
  });
});
