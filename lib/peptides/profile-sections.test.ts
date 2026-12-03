import { describe, expect, it } from "vitest";
import type { PeptideDetailDTO } from "@/lib/data/types";
import {
  buildPeptideCitationTargets,
  buildPeptideQuickFactDescriptors,
  buildPeptideReferences,
  buildPeptideToc,
  formatUsdRange,
  getVisibleLabelDoses,
  hasDosingSection,
  hasSideEffectsSection,
  summarizeStudyDesigns,
} from "@/lib/peptides/profile-sections";

function makePeptide(overrides: Partial<PeptideDetailDTO> = {}): PeptideDetailDTO {
  return {
    id: "pep-1",
    name: "Semaglutide",
    slug: "semaglutide",
    aliases: ["Wegovy", "Ozempic"],
    category: "GLP-1 & metabolic",
    isPeptide: true,
    chemicalClass: "31-amino-acid GLP-1 receptor agonist",
    summary: "Approved prescription GLP-1 receptor agonist.",
    evidenceGrade: "A",
    evidenceSummary: "Grade A clinical evidence.",
    legalStatus: "approved",
    routes: ["Subcutaneous injection", "Oral tablet"],
    halfLife: "~7 days",
    wadaStatus: "Not prohibited",
    rxRequired: true,
    popularRank: 1,
    sample: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
    createdAt: "2026-12-01T00:00:00.000Z",
    keyTakeaways: ["Approved drug backed by large trials."],
    mechanism: "Mimics native GLP-1.",
    body: "## Overview\n\nBody text.",
    storageDry: "Refrigerate at 2-8 C.",
    storageMixed: "Follow product leaflet.",
    reconstitutionPreset: {
      vialMg: 5,
      waterMl: 2,
      targetDoseMcg: 250,
      syringeType: "U-100",
    },
    labelDoses: [
      {
        indication: "Chronic weight management",
        dose: "0.25 mg to 2.4 mg",
        schedule: "Once weekly",
        route: "Subcutaneous injection",
        citation: "Wegovy prescribing record (NDA 215256)",
        sourceUrl:
          "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=215256",
      },
    ],
    studyDoseRanges: [
      {
        context: "STEP 1 trial",
        doseRange: "2.4 mg maintenance",
        frequency: "Once weekly",
        route: "Subcutaneous injection",
        citation: "Wilding et al., 2021",
        pmid: "33567185",
        doi: "10.1056/NEJMoa2032183",
      },
    ],
    sideEffects: [{ name: "Nausea", frequency: "Very common", severity: "common" }],
    contraindications: ["MEN 2"],
    interactions: [],
    regulatoryEntry: {
      id: "reg-1",
      slug: "semaglutide",
      peptideId: "pep-1",
      peptideSlug: "semaglutide",
      peptideName: "Semaglutide",
      evidenceGrade: "A",
      legalStatus: "approved",
      fdaStatus: "Approved prescription medicine.",
      approvedBrands: ["Ozempic", "Wegovy"],
      compounding503A: "Limited exceptions.",
      compounding503B: "Not permitted outside shortages.",
      compoundingSummary: "Limited exceptions.",
      rxRequired: true,
      wadaStatus: "Not prohibited",
      countryNotes: [],
      sourceUrl:
        "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=209637",
      sourceTitle: "Drugs@FDA: Semaglutide",
      checkedDate: "2026-12-01T00:00:00.000Z",
      changeLog: [
        {
          date: "2026-12-01T00:00:00.000Z",
          field: "checkedDate",
          from: "Unverified",
          to: "Verified approved status",
          sourceUrl:
            "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=215256",
        },
      ],
      sample: true,
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
    priceRanges: [
      {
        channel: "Brand-name list price",
        lowUsd: 900,
        highUsd: 1400,
        unit: "per month",
      },
    ],
    priceCheckedDate: "2026-12-01T00:00:00.000Z",
    halfLifeData: null,
    mixedShelfLife: [],
    perVialNotes: [],
    legalAccessSummary: "Available by prescription.",
    goals: [{ id: "g-1", name: "Weight loss", slug: "weight-loss" }],
    relatedPeptides: [],
    studies: [
      {
        id: "st-1",
        title: "Once-Weekly Semaglutide in Adults with Overweight or Obesity",
        slug: "step-1-wilding-2021",
        shortName: "STEP 1",
        authors: "Wilding JPH, et al.",
        journal: "N Engl J Med",
        year: 2021,
        type: "RCT",
        sampleSize: "1,961",
        finding: "-14.9% mean weight change.",
        pmid: "33567185",
        doi: "10.1056/NEJMoa2032183",
        sample: true,
      },
    ],
    faqs: [{ question: "Is it a peptide?", answer: "Yes." }],
    author: null,
    reviewer: null,
    lastReviewed: null,
    ...overrides,
  };
}

describe("peptide profile section helpers", () => {
  it("enforces PRD §9 separation: hides label doses for non-approved compounds", () => {
    const approved = makePeptide();
    expect(getVisibleLabelDoses(approved)).toHaveLength(1);

    const researchWithStrayLabel = makePeptide({
      legalStatus: "research-only",
      studyDoseRanges: [],
    });
    expect(getVisibleLabelDoses(researchWithStrayLabel)).toEqual([]);
    expect(hasDosingSection(researchWithStrayLabel)).toBe(false);
  });

  it("builds quick facts with Not a peptide prefix and reported study doses for non-approved entries", () => {
    const mk677 = makePeptide({
      name: "MK-677",
      slug: "mk-677",
      isPeptide: false,
      chemicalClass: "Oral small-molecule ghrelin mimetic",
      legalStatus: "restricted",
      labelDoses: [],
      studyDoseRanges: [
        {
          context: "2-year RCT",
          doseRange: "25 mg",
          frequency: "Once daily",
          route: "Oral",
          citation: "Nass et al. 2008",
          pmid: "18981485",
        },
      ],
      rxRequired: false,
    });

    const facts = buildPeptideQuickFactDescriptors(mk677);
    expect(facts.find((f) => f.id === "type")?.value).toContain("Not a peptide");
    expect(facts.find((f) => f.id === "dose")?.label).toBe(
      "Reported study dose",
    );
    expect(facts.find((f) => f.id === "rx")?.value).toBe("No");
  });

  it("deduplicates primary references by URL and maps inline citation indices", () => {
    const peptide = makePeptide();
    const refs = buildPeptideReferences(peptide);
    // Study + NDA 215256 (label) + NDA 209637 (regulatory); changeLog NDA 215256 deduplicated
    expect(refs).toHaveLength(3);

    const targets = buildPeptideCitationTargets(peptide, refs);
    expect(targets).toEqual([
      {
        id: "step-1-wilding-2021",
        index: 1,
        slug: "step-1-wilding-2021",
        pmid: "33567185",
        doi: "10.1056/NEJMoa2032183",
        label: "STEP 1 (2021)",
      },
    ]);
  });

  it("omits empty sections from StickyToc so TOC never points to hidden content", () => {
    const full = makePeptide();
    const fullToc = buildPeptideToc(full, {
      comparisonsCount: 1,
      referencesCount: 3,
    });
    expect(fullToc.map((t) => t.id)).toEqual([
      "quick-facts",
      "key-takeaways",
      "how-it-works",
      "evidence",
      "dosing",
      "reconstitution",
      "side-effects",
      "legal-status",
      "cost",
      "legal-access",
      "related",
      "faq",
      "references",
    ]);

    const minimal = makePeptide({
      legalStatus: "research-only",
      keyTakeaways: [],
      labelDoses: [],
      studyDoseRanges: [],
      reconstitutionPreset: null,
      sideEffects: [],
      contraindications: [],
      interactions: [],
      priceRanges: [],
      priceCheckedDate: null,
      legalAccessSummary: "",
      goals: [],
      relatedPeptides: [],
      faqs: [],
      studies: [],
      regulatoryEntry: null,
    });
    expect(hasSideEffectsSection(minimal)).toBe(false);
    const minimalToc = buildPeptideToc(minimal, {
      comparisonsCount: 0,
      referencesCount: 0,
    });
    expect(minimalToc.map((t) => t.id)).toEqual([
      "quick-facts",
      "how-it-works",
      "evidence",
      "legal-status",
    ]);
  });

  it("summarizes study designs and formats USD ranges", () => {
    const summary = summarizeStudyDesigns([
      {
        id: "1",
        title: "A",
        slug: "a",
        year: 2021,
        type: "RCT",
        sampleSize: "100",
        finding: "f",
        pmid: "1",
        doi: null,
        sample: true,
      },
      {
        id: "2",
        title: "B",
        slug: "b",
        year: 2022,
        type: "Animal",
        sampleSize: "20 rats",
        finding: "f",
        pmid: "2",
        doi: null,
        sample: true,
      },
    ]);
    expect(summary).toEqual({
      humanCount: 1,
      rctCount: 1,
      observationalCount: 0,
      animalCount: 1,
      inVitroCount: 0,
    });
    expect(formatUsdRange(900, 1400)).toBe("$900–$1,400");
    expect(formatUsdRange(250, 250)).toBe("$250");
  });
});
