import { describe, expect, it } from "vitest";
import type {
  GlossaryTermDetailDTO,
  GlossaryTermSummaryDTO,
  PeptideSummaryDTO,
} from "@/lib/data/types";
import {
  buildGlossaryToc,
  findPeptidesMentioningTerm,
  groupGlossaryTermsByLetter,
} from "@/lib/glossary/glossary-helpers";

function makeTerm(
  term: string,
  slug: string,
): GlossaryTermSummaryDTO {
  return {
    id: slug,
    term,
    slug,
    aka: [],
    definition: `${term} definition.`,
    sample: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

function makePeptideSummary(
  name: string,
  slug: string,
  legalStatus: PeptideSummaryDTO["legalStatus"],
): PeptideSummaryDTO {
  return {
    id: slug,
    name,
    slug,
    aliases: [],
    category: "Test",
    isPeptide: true,
    summary: "Summary.",
    evidenceGrade: "A",
    legalStatus,
    routes: ["Subcutaneous injection"],
    halfLife: "~7 days",
    wadaStatus: "Not prohibited",
    rxRequired: legalStatus === "approved",
    popularRank: null,
    sample: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

describe("glossary-helpers", () => {
  it("groups terms into alphabetical A–Z jump buckets and adds # only for numeric terms", () => {
    const alphaOnly = groupGlossaryTermsByLetter([
      makeTerm("Reconstitution", "reconstitution"),
      makeTerm("GLP-1 agonist", "glp-1-agonist"),
      makeTerm("Half-life", "half-life"),
    ]);

    expect(alphaOnly.letters[0]).toBe("A");
    expect(alphaOnly.letters).toHaveLength(26);
    expect(Array.from(alphaOnly.activeLetters)).toEqual(["G", "H", "R"]);
    expect(alphaOnly.groups.map((g) => g.anchorId)).toEqual([
      "letter-g",
      "letter-h",
      "letter-r",
    ]);

    const withNumeric = groupGlossaryTermsByLetter([
      makeTerm("503A pharmacy", "503a-pharmacy"),
      makeTerm("Half-life", "half-life"),
    ]);

    expect(withNumeric.letters[0]).toBe("#");
    expect(withNumeric.groups[0]?.anchorId).toBe("letter-num");
  });

  it("matches peptides mentioning a term or alias with whole-word boundaries and approved-first order", () => {
    const candidates = [
      {
        summary: makePeptideSummary("BPC-157", "bpc-157", "research-only"),
        searchableText: "Requires reconstituting a dry vial before laboratory work.",
      },
      {
        summary: makePeptideSummary("MK-677", "mk-677", "restricted"),
        searchableText: "Oral non-peptide compound; no mixing required.",
      },
      {
        summary: makePeptideSummary("Semaglutide", "semaglutide", "approved"),
        searchableText:
          "Commercial pens do not need reconstitution, unlike dry powders.",
      },
      {
        summary: makePeptideSummary("Unrelated", "unrelated", "research-only"),
        searchableText: "Word fragment superreconstitutionx should not match.",
      },
    ];

    const matched = findPeptidesMentioningTerm(
      { term: "Reconstitution", aka: ["reconstituting"] },
      candidates,
    );

    expect(matched.map((p) => p.slug)).toEqual(["semaglutide", "bpc-157"]);
  });

  it("builds glossary TOC strictly from present sections", () => {
    const term: GlossaryTermDetailDTO = {
      id: "g1",
      term: "Half-life",
      slug: "half-life",
      aka: ["elimination half-life"],
      definition: "Time required for plasma concentration to fall by half.",
      workedExample: "After 5 half-lives, ~97% is cleared.",
      body: "## Steady state\n\nCopy.\n\n## Clearance\n\nCopy.",
      related: [makeTerm("Reconstitution", "reconstitution")],
      faqs: [{ question: "Q?", answer: "A." }],
      author: null,
      reviewer: null,
      lastReviewed: null,
      sample: true,
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const toc = buildGlossaryToc(term, { mentioningPeptidesCount: 3 });
    expect(toc.map((t) => t.id)).toEqual([
      "definition",
      "worked-example",
      "steady-state",
      "clearance",
      "related-terms",
      "mentioned-in-peptides",
      "faq",
    ]);
  });
});
