import { describe, expect, it } from "vitest";
import {
  buildComparisonReferences,
  buildComparisonRowDescriptors,
  buildComparisonToc,
  canonicalComparisonSlug,
  evaluateComparisonPublishability,
  isCanonicalComparisonSlug,
  parseComparisonSlug,
  reverseComparisonSlug,
} from "@/lib/compare/comparison-helpers";
import type { ComparisonDetailDTO, PeptideDetailDTO } from "@/lib/data/types";

function makeWords(count: number): string {
  return Array.from({ length: count }, (_, idx) => `clinicalword${idx + 1}`).join(" ");
}

function makePeptideDetail(
  overrides: Partial<PeptideDetailDTO> & {
    name: string;
    slug: string;
    legalStatus: PeptideDetailDTO["legalStatus"];
  },
): PeptideDetailDTO {
  return {
    id: overrides.slug,
    aliases: [],
    category: "GLP-1 & metabolic",
    isPeptide: true,
    chemicalClass: "Peptide analogue",
    summary: "Summary.",
    evidenceGrade: "A",
    routes: ["Subcutaneous injection"],
    halfLife: "~7 days",
    wadaStatus: "Not prohibited",
    rxRequired: true,
    popularRank: null,
    sample: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
    keyTakeaways: [],
    mechanism: "Activates GLP-1 receptors.",
    body: "## Overview\n\nBody.",
    storageDry: "2-8 C",
    storageMixed: "Follow leaflet",
    reconstitutionPreset: null,
    labelDoses: [],
    studyDoseRanges: [],
    sideEffects: [],
    contraindications: [],
    interactions: [],
    regulatoryEntry: null,
    priceRanges: [],
    priceCheckedDate: null,
    halfLifeData: null,
    mixedShelfLife: [],
    perVialNotes: [],
    goals: [],
    relatedPeptides: [],
    studies: [],
    faqs: [],
    author: null,
    reviewer: null,
    lastReviewed: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("comparison-helpers", () => {
  it("parses, canonicalizes, and reverses comparison slugs including hyphenated peptide slugs", () => {
    expect(canonicalComparisonSlug("tirzepatide", "semaglutide")).toBe(
      "semaglutide-vs-tirzepatide",
    );
    expect(canonicalComparisonSlug("semaglutide", "tirzepatide")).toBe(
      "semaglutide-vs-tirzepatide",
    );
    expect(canonicalComparisonSlug("tb-500", "bpc-157")).toBe("bpc-157-vs-tb-500");

    expect(parseComparisonSlug("bpc-157-vs-tb-500")).toEqual({
      left: "bpc-157",
      right: "tb-500",
    });
    expect(reverseComparisonSlug("tirzepatide-vs-semaglutide")).toBe(
      "semaglutide-vs-tirzepatide",
    );
    expect(
      isCanonicalComparisonSlug(
        "semaglutide-vs-tirzepatide",
        "tirzepatide",
        "semaglutide",
      ),
    ).toBe(true);
    expect(
      isCanonicalComparisonSlug(
        "tirzepatide-vs-semaglutide",
        "semaglutide",
        "tirzepatide",
      ),
    ).toBe(false);

    // Rejects invalid / duplicate / malformed slugs
    expect(parseComparisonSlug("semaglutide-vs-semaglutide")).toBeNull();
    expect(parseComparisonSlug("not-a-comparison")).toBeNull();
    expect(parseComparisonSlug("a-vs-b-vs-c")).toBeNull();
    expect(reverseComparisonSlug("bad-slug")).toBeNull();
  });

  it("reuses the admin pre-publish checklist to block comparisons under 600 words and allow 600+ words", () => {
    const shortRes = evaluateComparisonPublishability({
      title: "Semaglutide vs Tirzepatide",
      metaDescription: "Side-by-side comparison of semaglutide and tirzepatide.",
      verdictSummary: "Both are approved once-weekly prescription medicines.",
      body: `## How they differ\n\n${makeWords(450)}`,
    });

    expect(shortRes.canPublish).toBe(false);
    expect(shortRes.meetsWordMinimum).toBe(false);
    expect(shortRes.wordCount).toBeLessThan(600);
    expect(shortRes.checklist.blockers.map((b) => b.id)).toContain(
      "comparison-word-count",
    );

    const validRes = evaluateComparisonPublishability({
      title: "Semaglutide vs Tirzepatide",
      metaDescription: "Side-by-side comparison of semaglutide and tirzepatide.",
      verdictSummary:
        "Both are approved once-weekly prescription medicines. Tirzepatide activates both GIP and GLP-1 receptors while semaglutide targets GLP-1 alone.",
      body: `## How they differ\n\n${makeWords(610)}`,
    });

    expect(validRes.canPublish).toBe(true);
    expect(validRes.meetsWordMinimum).toBe(true);
    expect(validRes.wordCount).toBeGreaterThanOrEqual(600);
  });

  it("builds PRD §7 side-by-side rows and keeps approved label doses distinct from non-approved study doses", () => {
    const approved = makePeptideDetail({
      name: "Semaglutide",
      slug: "semaglutide",
      legalStatus: "approved",
      labelDoses: [
        {
          indication: "Chronic weight management",
          dose: "0.25 mg to 2.4 mg",
          schedule: "Once weekly",
          route: "Subcutaneous injection",
          citation: "Wegovy NDA 215256",
        },
      ],
      priceRanges: [
        { channel: "List price", lowUsd: 900, highUsd: 1400, unit: "per month" },
      ],
    });

    const research = makePeptideDetail({
      name: "BPC-157",
      slug: "bpc-157",
      legalStatus: "research-only",
      evidenceGrade: "D",
      rxRequired: false,
      labelDoses: [
        {
          indication: "Should never show",
          dose: "Forbidden",
          schedule: "Daily",
          route: "Subcutaneous",
          citation: "Invalid",
        },
      ],
      studyDoseRanges: [
        {
          context: "Pilot IV study",
          doseRange: "10 mg to 20 mg",
          frequency: "Single infusion",
          route: "Intravenous",
          citation: "Lee & Burgess 2025",
          pmid: "40131143",
        },
      ],
    });

    const rows = buildComparisonRowDescriptors(approved, research);
    const doseRow = rows.find((r) => r.id === "typical-dose");
    expect(doseRow?.kind).toBe("text");
    if (doseRow?.kind === "text") {
      expect(doseRow.valueA).toContain("Label dose: 0.25 mg to 2.4 mg");
      expect(doseRow.valueB).toContain("Study dose: 10 mg to 20 mg");
      expect(doseRow.valueB).not.toContain("Forbidden");
    }

    const costRow = rows.find((r) => r.id === "cost-range");
    if (costRow?.kind === "text") {
      expect(costRow.valueA).toBe("$900–$1,400 per month");
      expect(costRow.valueB).toBe("Not listed");
    }
  });

  it("deduplicates references across both peptides and constructs a complete TOC", () => {
    const sharedStudy = {
      id: "s1",
      slug: "surpass-2-frias-2021",
      title: "Tirzepatide versus Semaglutide Once Weekly in Patients with Type 2 Diabetes",
      year: 2021,
      type: "RCT" as const,
      sampleSize: "1,879",
      finding: "Greater HbA1c and weight reduction with tirzepatide.",
      pmid: "34170647",
      doi: "10.1056/NEJMoa2107519",
      sample: true,
    };

    const a = makePeptideDetail({
      name: "Semaglutide",
      slug: "semaglutide",
      legalStatus: "approved",
      studies: [sharedStudy],
    });
    const b = makePeptideDetail({
      name: "Tirzepatide",
      slug: "tirzepatide",
      legalStatus: "approved",
      studies: [sharedStudy],
    });

    const refs = buildComparisonReferences(a, b);
    expect(refs).toHaveLength(1);
    expect(refs[0]?.id).toBe("surpass-2-frias-2021");

    const comparison: ComparisonDetailDTO = {
      id: "c1",
      title: "Semaglutide vs Tirzepatide",
      slug: "semaglutide-vs-tirzepatide",
      verdictSummary: "Direct answer.",
      peptideA: a,
      peptideB: b,
      body: "## How they differ\n\nText.\n\n## Can they be combined?\n\nNo.",
      faqs: [{ question: "Q?", answer: "A." }],
      relatedComparisons: [],
      author: null,
      reviewer: null,
      lastReviewed: null,
      sample: true,
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const toc = buildComparisonToc(comparison, {
      hasRelated: true,
      referencesCount: refs.length,
    });
    expect(toc.map((t) => t.id)).toEqual([
      "direct-answer",
      "side-by-side",
      "how-they-differ",
      "can-they-be-combined",
      "related-links",
      "faq",
      "references",
    ]);
  });
});
