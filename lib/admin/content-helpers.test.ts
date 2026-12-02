import { describe, expect, it } from "vitest";
import { REQUIRE_REVIEWER_TO_PUBLISH } from "@/lib/admin/config";
import { escapeCsvCell, formatSubscribersCsv } from "@/lib/admin/csv";
import {
  inspectMarkdownStructure,
  runPrePublishChecklist,
} from "@/lib/admin/pre-publish";
import { appendRegulatoryStatusChanges } from "@/lib/admin/regulatory-changelog";
import {
  getPublicPathsForEntity,
  planSlugRedirects,
} from "@/lib/admin/slug-redirects";
import { ALLOWED_SOURCE_DOMAINS } from "@/lib/content/outbound-links";
import { ALLOWED_SOURCE_DOMAINS as SCRIPT_ALLOWED_SOURCE_DOMAINS } from "@/scripts/content/banned";

function makeWords(count: number): string {
  return Array.from({ length: count }, (_, idx) => `word${idx + 1}`).join(" ");
}

describe("pre-publish checklist", () => {
  it("reuses the exact ALLOWED_SOURCE_DOMAINS reference from scripts/content/banned", () => {
    expect(ALLOWED_SOURCE_DOMAINS).toBe(SCRIPT_ALLOWED_SOURCE_DOMAINS);
    expect(REQUIRE_REVIEWER_TO_PUBLISH).toBe(false);
  });

  it("enforces single H1 without false-triggering on comments inside fenced code blocks", () => {
    const withCodeComment = [
      "## Overview",
      "",
      "Plain paragraph explaining reconstitution maths.",
      "",
      "```bash",
      "# This comment is inside a code fence, not an H1",
      "echo ok",
      "```",
    ].join("\n");

    const okStructure = inspectMarkdownStructure(withCodeComment);
    expect(okStructure.h1Headings).toEqual([]);
    expect(okStructure.emptyHeadings).toEqual([]);

    const withBodyH1 = "# Duplicate page H1\n\nSome content.";
    const badResult = runPrePublishChecklist({
      entityType: "glossary",
      title: "Lyophilised",
      metaDescription: "Plain definition of freeze-dried peptide vials.",
      markdown: withBodyH1,
    });

    expect(badResult.canPublish).toBe(false);
    expect(badResult.blockers.map((b) => b.id)).toContain("single-h1");
  });

  it("blocks missing meta descriptions on page collections", () => {
    const res = runPrePublishChecklist({
      entityType: "glossary",
      title: "Reconstitution",
      metaDescription: "   ",
      markdown: "## Definition\n\nMixing dry powder with diluent.",
    });

    expect(res.canPublish).toBe(false);
    expect(res.blockers.map((b) => b.id)).toContain("meta-description");
  });

  it("enforces 600-word minimum on comparisons", () => {
    const shortComp = runPrePublishChecklist({
      entityType: "comparisons",
      title: "Semaglutide vs Tirzepatide",
      metaDescription: "Side-by-side comparison of clinical evidence and dosing.",
      markdown: `## Direct answer\n\n${makeWords(590)}`,
    });
    expect(shortComp.canPublish).toBe(false);
    expect(shortComp.blockers.map((b) => b.id)).toContain(
      "comparison-word-count",
    );

    const longComp = runPrePublishChecklist({
      entityType: "comparisons",
      title: "Semaglutide vs Tirzepatide",
      metaDescription: "Side-by-side comparison of clinical evidence and dosing.",
      markdown: `## Direct answer\n\n${makeWords(610)}`,
    });
    expect(longComp.canPublish).toBe(true);
    expect(longComp.wordCount).toBeGreaterThanOrEqual(600);
  });

  it("enforces 200-word unique minimum on Stage 12 per-vial pages", () => {
    const shortVial = runPrePublishChecklist({
      entityType: "per-vial",
      title: "BPC-157 5 mg reconstitution",
      metaDescription: "Worked reconstitution maths for a 5 mg BPC-157 vial.",
      markdown: `## Worked example\n\n${makeWords(150)}`,
    });
    expect(shortVial.canPublish).toBe(false);
    expect(shortVial.blockers.map((b) => b.id)).toContain(
      "per-vial-word-count",
    );

    const validVial = runPrePublishChecklist({
      entityType: "per-vial",
      title: "BPC-157 5 mg reconstitution",
      metaDescription: "Worked reconstitution maths for a 5 mg BPC-157 vial.",
      markdown: `## Worked example\n\n${makeWords(210)}`,
    });
    expect(validVial.canPublish).toBe(true);
  });

  it("detects empty sections while allowing parent headings followed by populated subheadings", () => {
    const validNested = [
      "## Evidence summary",
      "",
      "### Human trials",
      "",
      "Randomised trials reported weight reduction over 68 weeks.",
    ].join("\n");
    expect(inspectMarkdownStructure(validNested).emptyHeadings).toEqual([]);

    const emptyMiddle = [
      "## Overview",
      "",
      "## Dosing",
      "",
      "Dosing details go here.",
    ].join("\n");
    expect(inspectMarkdownStructure(emptyMiddle).emptyHeadings).toEqual([
      "Overview",
    ]);

    const res = runPrePublishChecklist({
      entityType: "peptides",
      title: "Semaglutide",
      metaDescription: "Evidence summary and dosing maths for semaglutide.",
      markdown: emptyMiddle,
    });
    expect(res.canPublish).toBe(false);
    expect(res.blockers.map((b) => b.id)).toContain("no-empty-sections");
  });

  it("treats missing reviewer/lastReviewed as a warning by default (D2 open) and blocks when REQUIRE_REVIEWER_TO_PUBLISH is enabled", () => {
    const baseInput = {
      entityType: "peptides" as const,
      title: "Semaglutide",
      metaDescription: "Clinical summary for semaglutide.",
      markdown: "## Summary\n\nEvidence comes from phase 3 clinical trials.",
      reviewer: null,
      lastReviewed: null,
    };

    const devResult = runPrePublishChecklist(baseInput);
    expect(devResult.canPublish).toBe(true);
    expect(devResult.warnings.map((w) => w.id)).toContain("medical-review");
    expect(devResult.blockers).toEqual([]);

    const launchResult = runPrePublishChecklist(baseInput, {
      requireReviewerToPublish: true,
    });
    expect(launchResult.canPublish).toBe(false);
    expect(launchResult.blockers.map((b) => b.id)).toContain("medical-review");

    const reviewedLaunch = runPrePublishChecklist(
      {
        ...baseInput,
        reviewer: "507f1f77bcf86cd799439011",
        lastReviewed: new Date("2026-12-01T00:00:00.000Z"),
      },
      { requireReviewerToPublish: true },
    );
    expect(reviewedLaunch.canPublish).toBe(true);
    expect(reviewedLaunch.warnings).toEqual([]);
  });

  it("blocks disallowed outbound domains and tracking parameters while permitting allowlisted sources", () => {
    const good = runPrePublishChecklist({
      entityType: "glossary",
      title: "Half-life",
      metaDescription: "How biological half-life is measured in pharmacology.",
      markdown:
        "## Definition\n\nSee [PubMed](https://pubmed.ncbi.nlm.nih.gov/33567185/) and [internal guide](/guides/reconstitution).",
    });
    expect(good.canPublish).toBe(true);

    const sellerLink = runPrePublishChecklist({
      entityType: "glossary",
      title: "Half-life",
      metaDescription: "How biological half-life is measured.",
      markdown:
        "## Definition\n\nCompare vials at [PeptideShop](https://peptideshop.example/vials).",
    });
    expect(sellerLink.canPublish).toBe(false);
    expect(sellerLink.blockers.map((b) => b.id)).toContain("outbound-links");

    const trackingParam = runPrePublishChecklist({
      entityType: "glossary",
      title: "Half-life",
      metaDescription: "How biological half-life is measured.",
      markdown:
        "## Definition\n\nSource: https://pubmed.ncbi.nlm.nih.gov/33567185/?utm_source=aff",
    });
    expect(trackingParam.canPublish).toBe(false);
    expect(trackingParam.blockers.map((b) => b.id)).toContain("outbound-links");
  });
});

describe("regulatory auto-changeLog", () => {
  const prev = {
    legalStatus: "research-only" as const,
    fdaStatus: "Not approved for human use.",
    compounding503A: "Category 2 bulk substance.",
    compounding503B: "Not on interim list.",
    rxRequired: false,
    wadaStatus: "Prohibited at all times (S0).",
    sourceUrl: "https://www.fda.gov/drugs",
  };

  it("appends changeLog entries automatically for every status field that changed", () => {
    const now = new Date("2026-12-02T12:00:00.000Z");
    const result = appendRegulatoryStatusChanges(
      prev,
      {
        ...prev,
        legalStatus: "restricted",
        rxRequired: true,
        sourceUrl: "https://www.federalregister.gov/documents/2026/10/30/example",
      },
      [],
      now,
    );

    expect(result.appended).toHaveLength(2);
    expect(result.changeLog).toHaveLength(2);
    expect(result.appended[0]).toMatchObject({
      field: "legalStatus",
      from: "research-only",
      to: "restricted",
      sourceUrl: "https://www.federalregister.gov/documents/2026/10/30/example",
    });
    expect(result.appended[1]).toMatchObject({
      field: "rxRequired",
      from: "No prescription required",
      to: "Prescription required",
    });
  });

  it("skips duplicate identical entries already logged on the same UTC day", () => {
    const now = new Date("2026-12-02T15:30:00.000Z");
    const existing = [
      {
        date: new Date("2026-12-02T09:00:00.000Z"),
        field: "legalStatus",
        from: "research-only",
        to: "restricted",
        sourceUrl: "https://www.fda.gov/drugs",
      },
    ];
    const result = appendRegulatoryStatusChanges(
      prev,
      { ...prev, legalStatus: "restricted" },
      existing,
      now,
    );

    expect(result.appended).toHaveLength(0);
    expect(result.changeLog).toHaveLength(1);
  });
});

describe("automatic slug-change redirects", () => {
  it("plans 301 redirects when slug or post type changes", () => {
    expect(
      planSlugRedirects(
        { section: "glossary", slug: "old-term" },
        { section: "glossary", slug: "new-term" },
      ),
    ).toEqual([
      {
        from: "/glossary/old-term",
        to: "/glossary/new-term",
        code: 301,
        note: "Auto-created on glossary slug change",
      },
    ]);

    expect(
      planSlugRedirects(
        { section: "posts", slug: "hhs-update", postType: "guide" },
        { section: "posts", slug: "hhs-update", postType: "news" },
      ),
    ).toEqual([
      {
        from: "/guides/hhs-update",
        to: "/news/hhs-update",
        code: 301,
        note: "Auto-created on posts slug change",
      },
    ]);

    expect(
      getPublicPathsForEntity({
        section: "people",
        slug: "jane-doe",
        personRole: "both",
      }),
    ).toEqual(["/authors/jane-doe", "/reviewers/jane-doe"]);

    expect(
      planSlugRedirects(
        { section: "peptides", slug: "semaglutide" },
        { section: "peptides", slug: "semaglutide" },
      ),
    ).toEqual([]);
  });
});

describe("subscribers CSV formatting", () => {
  it("formats RFC 4180 CSV and neutralizes spreadsheet formula injection", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');

    const csv = formatSubscribersCsv([
      {
        email: "reader@example.com",
        status: "confirmed",
        sourcePage: "/peptides/semaglutide",
        createdAt: "2026-12-01T10:00:00.000Z",
        confirmedAt: "2026-12-01T10:05:00.000Z",
        unsubscribedAt: null,
      },
      {
        email: "+evil@example.com",
        status: "pending",
        sourcePage: '/guides/a, "b"',
        createdAt: "2026-12-02T00:00:00.000Z",
        confirmedAt: null,
        unsubscribedAt: null,
      },
    ]);

    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "email,status,sourcePage,createdAt,confirmedAt,unsubscribedAt",
    );
    expect(lines[1]).toBe(
      "reader@example.com,confirmed,/peptides/semaglutide,2026-12-01T10:00:00.000Z,2026-12-01T10:05:00.000Z,",
    );
    expect(lines[2]).toBe(
      "'+evil@example.com,pending,\"/guides/a, \"\"b\"\"\",2026-12-02T00:00:00.000Z,,",
    );
  });
});
