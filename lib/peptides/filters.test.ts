import { describe, expect, it } from "vitest";
import type { PeptideSummaryDTO } from "@/lib/data/types";
import {
  DEFAULT_PEPTIDE_FILTERS,
  extractPeptideCategories,
  filterPeptides,
  getIndexLetter,
  groupPeptidesAlphabetically,
  hasActivePeptideFilters,
} from "@/lib/peptides/filters";

const FIXTURES: PeptideSummaryDTO[] = [
  {
    id: "1",
    name: "Semaglutide",
    slug: "semaglutide",
    aliases: ["Ozempic", "Wegovy"],
    category: "GLP-1 & metabolic",
    isPeptide: true,
    chemicalClass: "31-amino-acid GLP-1 agonist",
    summary: "Approved prescription GLP-1 receptor agonist.",
    evidenceGrade: "A",
    legalStatus: "approved",
    routes: ["Subcutaneous injection", "Oral tablet"],
    halfLife: "~7 days",
    wadaStatus: "Not prohibited",
    rxRequired: true,
    popularRank: 1,
    sample: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: "2",
    name: "BPC-157",
    slug: "bpc-157",
    aliases: ["Body Protection Compound-157"],
    category: "Healing & recovery",
    isPeptide: true,
    summary: "Unapproved 15-amino-acid research peptide.",
    evidenceGrade: "D",
    legalStatus: "research-only",
    routes: ["Subcutaneous injection"],
    halfLife: "Not established",
    wadaStatus: "Prohibited (S0)",
    rxRequired: false,
    popularRank: 3,
    sample: true,
    updatedAt: "2026-12-02T00:00:00.000Z",
  },
  {
    id: "3",
    name: "MK-677",
    slug: "mk-677",
    aliases: ["Ibutamoren"],
    category: "Growth hormone",
    isPeptide: false,
    chemicalClass: "Oral non-peptide ghrelin receptor agonist",
    summary: "Oral small-molecule secretagogue (not a peptide).",
    evidenceGrade: "B",
    legalStatus: "restricted",
    routes: ["Oral capsule"],
    halfLife: "~24 hours",
    wadaStatus: "Prohibited (S2)",
    rxRequired: false,
    popularRank: 6,
    sample: true,
    updatedAt: "2026-12-03T00:00:00.000Z",
  },
  {
    id: "4",
    name: "Sermorelin",
    slug: "sermorelin",
    aliases: ["Geref"],
    category: "Growth hormone",
    isPeptide: true,
    summary: "GHRH analogue eligible for 503A compounding.",
    evidenceGrade: "B",
    legalStatus: "compoundable",
    routes: ["Subcutaneous injection"],
    halfLife: "~11-12 minutes",
    wadaStatus: "Prohibited (S2)",
    rxRequired: true,
    popularRank: 2,
    sample: true,
    updatedAt: "2026-12-02T00:00:00.000Z",
  },
];

describe("peptide index filters and alphabetical grouping", () => {
  it("extracts unique sorted categories", () => {
    expect(extractPeptideCategories(FIXTURES)).toEqual([
      "GLP-1 & metabolic",
      "Growth hormone",
      "Healing & recovery",
    ]);
  });

  it("filters by category, evidence grade, legal status, and alias query", () => {
    expect(filterPeptides(FIXTURES, DEFAULT_PEPTIDE_FILTERS)).toHaveLength(4);

    expect(
      filterPeptides(FIXTURES, {
        ...DEFAULT_PEPTIDE_FILTERS,
        category: "Growth hormone",
      }).map((p) => p.slug),
    ).toEqual(["mk-677", "sermorelin"]);

    expect(
      filterPeptides(FIXTURES, {
        ...DEFAULT_PEPTIDE_FILTERS,
        evidenceGrade: "B",
        legalStatus: "restricted",
      }).map((p) => p.slug),
    ).toEqual(["mk-677"]);

    expect(
      filterPeptides(FIXTURES, {
        ...DEFAULT_PEPTIDE_FILTERS,
        query: "ibutamoren",
      }).map((p) => p.slug),
    ).toEqual(["mk-677"]);

    expect(
      filterPeptides(FIXTURES, {
        ...DEFAULT_PEPTIDE_FILTERS,
        query: "ozempic",
      }).map((p) => p.slug),
    ).toEqual(["semaglutide"]);
  });

  it("groups peptides A-Z with non-alpha names sorted into #", () => {
    expect(getIndexLetter("BPC-157")).toBe("B");
    expect(getIndexLetter("5-Amino-1MQ")).toBe("#");

    const groups = groupPeptidesAlphabetically(FIXTURES);
    expect(groups.map((g) => g.letter)).toEqual(["B", "M", "S"]);
    expect(groups[2]?.items.map((p) => p.slug)).toEqual([
      "semaglutide",
      "sermorelin",
    ]);
  });

  it("detects whether any filter is active", () => {
    expect(hasActivePeptideFilters(DEFAULT_PEPTIDE_FILTERS)).toBe(false);
    expect(
      hasActivePeptideFilters({
        ...DEFAULT_PEPTIDE_FILTERS,
        legalStatus: "approved",
      }),
    ).toBe(true);
    expect(
      hasActivePeptideFilters({
        ...DEFAULT_PEPTIDE_FILTERS,
        query: "  bpc ",
      }),
    ).toBe(true);
  });
});
