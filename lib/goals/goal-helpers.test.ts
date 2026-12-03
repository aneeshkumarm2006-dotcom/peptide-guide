import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { serializeGoalDetail } from "@/lib/data/serializers";
import type { GoalDetailDTO, GoalPeptideRowDTO, StudyDTO } from "@/lib/data/types";
import {
  buildGoalCitationTargets,
  buildGoalReferences,
  buildGoalToc,
  computeGoalStatusBreakdown,
  formatPeptideCostSummary,
  orderGoalPeptides,
} from "@/lib/goals/goal-helpers";
import type { GoalDocument } from "@/lib/models/index";

function makeStudy(overrides: Partial<StudyDTO> = {}): StudyDTO {
  return {
    id: "study-1",
    title: "Once-Weekly Semaglutide in Adults with Overweight or Obesity",
    slug: "step-1-wilding-2021",
    shortName: "STEP 1 (Wilding et al.)",
    authors: "Wilding JPH et al.",
    journal: "N Engl J Med",
    year: 2021,
    type: "RCT",
    sampleSize: "1,961",
    finding: "Mean body-weight change of -14.9% at 68 weeks.",
    pmid: "33567185",
    doi: "10.1056/NEJMoa2032183",
    sample: true,
    ...overrides,
  };
}

function makeGoalPeptide(
  overrides: Partial<GoalPeptideRowDTO> & {
    name: string;
    slug: string;
    legalStatus: GoalPeptideRowDTO["legalStatus"];
  },
): GoalPeptideRowDTO {
  return {
    id: overrides.slug,
    aliases: [],
    category: "GLP-1 & metabolic",
    isPeptide: true,
    summary: "Sample summary.",
    evidenceGrade: "A",
    routes: ["Subcutaneous injection"],
    halfLife: "~7 days",
    wadaStatus: "Not prohibited",
    rxRequired: true,
    popularRank: null,
    sample: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
    priceRanges: [],
    priceCheckedDate: null,
    reconstitutionPreset: null,
    studies: [],
    ...overrides,
  };
}

describe("goal-helpers", () => {
  it("lists approved medicines strictly before compoundable, research-only, and restricted compounds while preserving within-tier order", () => {
    const scrambled = [
      makeGoalPeptide({ name: "MK-677", slug: "mk-677", legalStatus: "restricted" }),
      makeGoalPeptide({ name: "BPC-157", slug: "bpc-157", legalStatus: "research-only" }),
      makeGoalPeptide({ name: "Sermorelin", slug: "sermorelin", legalStatus: "compoundable" }),
      makeGoalPeptide({ name: "Tirzepatide", slug: "tirzepatide", legalStatus: "approved" }),
      makeGoalPeptide({ name: "TB-500", slug: "tb-500", legalStatus: "research-only" }),
      makeGoalPeptide({ name: "Semaglutide", slug: "semaglutide", legalStatus: "approved" }),
      makeGoalPeptide({ name: "Ipamorelin", slug: "ipamorelin", legalStatus: "restricted" }),
    ];

    const ordered = orderGoalPeptides(scrambled);
    expect(ordered.map((p) => p.slug)).toEqual([
      "tirzepatide",
      "semaglutide",
      "sermorelin",
      "bpc-157",
      "tb-500",
      "mk-677",
      "ipamorelin",
    ]);
  });

  it("enforces approved-first ordering inside serializeGoalDetail and omits draft peptides", () => {
    const now = new Date("2026-12-02T00:00:00.000Z");
    const makeDbPeptide = (
      name: string,
      slug: string,
      legalStatus: "approved" | "compoundable" | "research-only" | "restricted",
      status: "published" | "draft" = "published",
    ) => ({
      _id: new mongoose.Types.ObjectId(),
      name,
      slug,
      aliases: [],
      category: "Test",
      isPeptide: true,
      summary: `${name} summary.`,
      evidenceGrade: "A" as const,
      legalStatus,
      routes: ["Subcutaneous injection"],
      halfLife: "~5 days",
      wadaStatus: "Not prohibited",
      rxRequired: legalStatus === "approved",
      popularRank: null,
      priceRanges: [],
      priceCheckedDate: null,
      reconstitutionPreset: null,
      studies: [],
      status,
      sample: true,
      updatedAt: now,
    });

    const goalDoc = {
      _id: new mongoose.Types.ObjectId(),
      name: "Weight loss",
      slug: "weight-loss",
      intro: "Evidence-first overview.",
      body: "## What the evidence supports\n\nApproved options first.",
      peptides: [
        makeDbPeptide("BPC-157", "bpc-157", "research-only"),
        makeDbPeptide("Draft Drug", "draft-drug", "approved", "draft"),
        makeDbPeptide("Sermorelin", "sermorelin", "compoundable"),
        makeDbPeptide("Semaglutide", "semaglutide", "approved"),
        makeDbPeptide("MK-677", "mk-677", "restricted"),
        makeDbPeptide("Tirzepatide", "tirzepatide", "approved"),
      ],
      relatedGoals: [],
      faqs: [],
      displayOrder: 1,
      author: null,
      reviewer: null,
      lastReviewed: null,
      status: "published",
      sample: true,
      createdAt: now,
      updatedAt: now,
    } as unknown as GoalDocument;

    const dto = serializeGoalDetail(goalDoc);
    expect(dto.peptideCount).toBe(5);
    expect(dto.peptides.map((p) => p.slug)).toEqual([
      "semaglutide",
      "tirzepatide",
      "sermorelin",
      "bpc-157",
      "mk-677",
    ]);
  });

  it("computes status breakdowns and formats neutral cost ranges", () => {
    const breakdown = computeGoalStatusBreakdown([
      { legalStatus: "approved" },
      { legalStatus: "approved" },
      { legalStatus: "compoundable" },
      { legalStatus: "research-only" },
      { legalStatus: "restricted" },
    ]);

    expect(breakdown).toEqual({
      total: 5,
      approved: 2,
      compoundable: 1,
      researchOnly: 1,
      restricted: 1,
    });

    expect(formatPeptideCostSummary([])).toBe("Not listed");
    expect(
      formatPeptideCostSummary([
        {
          channel: "Brand list price",
          lowUsd: 900,
          highUsd: 1400,
          unit: "per month",
        },
      ]),
    ).toBe("$900–$1,400 per month");
  });

  it("deduplicates study references across goal peptides and builds TOC sections cleanly", () => {
    const sharedStudy = makeStudy();
    const newerStudy = makeStudy({
      id: "study-2",
      slug: "surmount-1-jastreboff-2022",
      title: "Tirzepatide Once Weekly for the Treatment of Obesity",
      year: 2022,
      pmid: "35658024",
      doi: "10.1056/NEJMoa2206038",
    });

    const peptides = [
      makeGoalPeptide({
        name: "Semaglutide",
        slug: "semaglutide",
        legalStatus: "approved",
        studies: [sharedStudy],
      }),
      makeGoalPeptide({
        name: "Tirzepatide",
        slug: "tirzepatide",
        legalStatus: "approved",
        studies: [sharedStudy, newerStudy],
      }),
    ];

    const refs = buildGoalReferences(peptides);
    expect(refs.map((r) => r.id)).toEqual([
      "surmount-1-jastreboff-2022",
      "step-1-wilding-2021",
    ]);

    const targets = buildGoalCitationTargets(peptides, refs);
    expect(targets).toHaveLength(2);
    expect(targets[0]).toMatchObject({ id: "surmount-1-jastreboff-2022", index: 1 });
    expect(targets[1]).toMatchObject({ id: "step-1-wilding-2021", index: 2 });

    const goal: GoalDetailDTO = {
      id: "g1",
      name: "Weight loss",
      slug: "weight-loss",
      intro: "Intro text.",
      displayOrder: 1,
      peptideCount: 2,
      sample: true,
      updatedAt: "2026-12-01T00:00:00.000Z",
      body: "## What the evidence supports\n\nCopy.\n\n## Safety\n\nCopy.",
      peptides,
      relatedGoals: [],
      faqs: [{ question: "Q1?", answer: "A1." }],
      author: null,
      reviewer: null,
      lastReviewed: null,
    };

    const toc = buildGoalToc(goal, { hasRelated: true, referencesCount: refs.length });
    expect(toc.map((t) => t.id)).toEqual([
      "compared-compounds",
      "what-the-evidence-supports",
      "safety",
      "related-links",
      "faq",
      "references",
    ]);
  });
});
