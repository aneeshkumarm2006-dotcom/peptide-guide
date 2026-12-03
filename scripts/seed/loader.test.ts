import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  SeedValidationError,
  loadAndValidateSeedDirectory,
  summarizeSeedDataset,
  validateSeedCrossReferences,
} from "@/scripts/seed/loader";

describe("content-seed loader and Zod validation", () => {
  it("loads and validates the repository content-seed sample files", () => {
    const dataset = loadAndValidateSeedDirectory(
      path.join(process.cwd(), "content-seed"),
    );

    expect(dataset.peptides.map((r) => r.data.slug)).toContain("semaglutide");
    expect(dataset.goals.map((r) => r.data.slug)).toContain("weight-loss");
    expect(dataset.glossary.map((r) => r.data.slug)).toContain("reconstitution");
    expect(dataset.posts.map((r) => r.data.slug)).toContain(
      "how-to-reconstitute-peptides",
    );
    expect(dataset.regulatory.map((r) => r.data.slug)).toContain("semaglutide");
    expect(dataset.studies.length).toBeGreaterThanOrEqual(2);
    expect(dataset.redirects.map((r) => r.data.from)).toContain(
      "/old-semaglutide",
    );

    // Trust, legal, and utility pages live in content-seed/pages/*.md
    const pageSlugs = dataset.pages.map((r) => r.data.slug);
    expect(pageSlugs).toEqual(
      expect.arrayContaining([
        "about",
        "methodology",
        "editorial-policy",
        "medical-disclaimer",
        "privacy",
        "terms",
        "faq",
      ]),
    );

    // Privacy and terms carry internal front-matter flag (D13), never shown in body copy
    const privacy = dataset.pages.find((r) => r.data.slug === "privacy");
    const terms = dataset.pages.find((r) => r.data.slug === "terms");
    expect(privacy?.data.legalReviewStatus).toBe("Draft pending legal review");
    expect(terms?.data.legalReviewStatus).toBe("Draft pending legal review");
    expect(privacy?.data.body).not.toContain("Draft pending legal review");
    expect(terms?.data.body).not.toContain("Draft pending legal review");

    // One editorial author profile with no photo and no fake credentials (D2)
    expect(dataset.people).toHaveLength(1);
    const editorialTeam = dataset.people[0]?.data;
    expect(editorialTeam?.slug).toBe("editorial-team");
    expect(editorialTeam?.name).toBe("My Peptide Guide editorial team");
    expect(editorialTeam?.role).toBe("author");
    expect(editorialTeam?.credentials).toBe("");
    expect(editorialTeam?.photo).toBeNull();

    // D2: no invented reviewer until a real credentialed reviewer signs off;
    // CP1 and CP2 launch profiles have replaced their sample: true fixtures (sample: false).
    const launchSlugs = new Set([
      "semaglutide",
      "tirzepatide",
      "liraglutide",
      "retatrutide",
      "cagrilintide",
      "aod-9604",
      "tesamorelin",
      "sermorelin",
      "ipamorelin",
      "cjc-1295-no-dac",
    ]);
    for (const slug of launchSlugs) {
      const peptide = dataset.peptides.find((r) => r.data.slug === slug);
      expect(peptide?.data.sample).toBe(false);
      expect(peptide?.data.status).toBe("published");
    }

    for (const record of [
      ...dataset.peptides,
      ...dataset.goals,
      ...dataset.glossary,
      ...dataset.posts,
    ]) {
      expect(typeof record.data.sample).toBe("boolean");
      expect(record.data.reviewer).toBeNull();
      expect(record.data.lastReviewed).toBeNull();
    }
  });

  it("fails loudly naming the offending file when Zod validation fails", () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-seed-test-"));
    try {
      const peptidesDir = path.join(tmpDir, "peptides");
      mkdirSync(peptidesDir, { recursive: true });
      const badFile = path.join(peptidesDir, "broken-peptide.md");
      writeFileSync(
        badFile,
        [
          "---",
          "name: Broken Compound",
          "slug: INVALID SLUG",
          "evidenceGrade: Z",
          "legalStatus: approved",
          "---",
          "Short body.",
        ].join("\n"),
        "utf8",
      );

      expect(() => loadAndValidateSeedDirectory(tmpDir)).toThrowError(
        SeedValidationError,
      );

      try {
        loadAndValidateSeedDirectory(tmpDir);
      } catch (error) {
        expect(error).toBeInstanceOf(SeedValidationError);
        const message = (error as Error).message;
        expect(message).toContain("broken-peptide.md");
        expect(message).toContain("slug");
        expect(message).toContain("evidenceGrade");
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("validates cross-document slug references in dry-run mode and rejects dangling slugs", () => {
    const repoDataset = loadAndValidateSeedDirectory(
      path.join(process.cwd(), "content-seed"),
    );
    expect(() => validateSeedCrossReferences(repoDataset)).not.toThrow();
    const summary = summarizeSeedDataset(repoDataset);
    expect(summary.peptides).toBeGreaterThanOrEqual(1);

    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-seed-xref-"));
    try {
      mkdirSync(path.join(tmpDir, "goals"), { recursive: true });
      writeFileSync(
        path.join(tmpDir, "goals", "orphan-goal.md"),
        [
          "---",
          "name: Orphan Goal",
          "slug: orphan-goal",
          "intro: Goal referencing a missing peptide.",
          'peptides: ["does-not-exist"]',
          "---",
          "Body text.",
        ].join("\n"),
        "utf8",
      );

      const dataset = loadAndValidateSeedDirectory(tmpDir);
      expect(() => validateSeedCrossReferences(dataset)).toThrowError(
        SeedValidationError,
      );
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("enforces canonical alphabetical slug order and the 600-word pre-publish bar on published comparisons", () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-seed-compare-"));
    try {
      mkdirSync(path.join(tmpDir, "peptides"), { recursive: true });
      mkdirSync(path.join(tmpDir, "comparisons"), { recursive: true });

      const makePeptideFile = (slug: string, name: string) =>
        [
          "---",
          `name: ${name}`,
          `slug: ${slug}`,
          "category: GLP-1 & metabolic",
          "summary: Sample summary.",
          "mechanism: Sample mechanism.",
          "evidenceGrade: A",
          'routes: ["Subcutaneous injection"]',
          'halfLife: "~7 days"',
          "storageDry: Refrigerate.",
          "storageMixed: Follow leaflet.",
          "wadaStatus: Not prohibited",
          "legalStatus: approved",
          "status: published",
          "sample: true",
          "---",
          "## Overview",
          "",
          "Sample body copy.",
        ].join("\n");

      writeFileSync(
        path.join(tmpDir, "peptides", "semaglutide.md"),
        makePeptideFile("semaglutide", "Semaglutide"),
        "utf8",
      );
      writeFileSync(
        path.join(tmpDir, "peptides", "tirzepatide.md"),
        makePeptideFile("tirzepatide", "Tirzepatide"),
        "utf8",
      );

      // 1. Reversed non-canonical slug must fail
      const reversedPath = path.join(
        tmpDir,
        "comparisons",
        "tirzepatide-vs-semaglutide.md",
      );
      writeFileSync(
        reversedPath,
        [
          "---",
          "title: Tirzepatide vs Semaglutide",
          "slug: tirzepatide-vs-semaglutide",
          "metaDescription: Comparison of tirzepatide and semaglutide.",
          "peptideA: tirzepatide",
          "peptideB: semaglutide",
          "verdictSummary: Direct answer sentence one. Sentence two.",
          "status: draft",
          "sample: true",
          "---",
          "## Overview",
          "",
          "Short draft body.",
        ].join("\n"),
        "utf8",
      );

      const reversedDataset = loadAndValidateSeedDirectory(tmpDir);
      expect(() => validateSeedCrossReferences(reversedDataset)).toThrowError(
        /canonical alphabetical order "semaglutide-vs-tirzepatide"/i,
      );

      // 2. Canonical slug but published with < 600 words must fail via admin checklist
      rmSync(reversedPath);
      writeFileSync(
        path.join(tmpDir, "comparisons", "semaglutide-vs-tirzepatide.md"),
        [
          "---",
          "title: Semaglutide vs Tirzepatide",
          "slug: semaglutide-vs-tirzepatide",
          "metaDescription: Comparison of semaglutide and tirzepatide.",
          "peptideA: semaglutide",
          "peptideB: tirzepatide",
          "verdictSummary: Direct answer sentence one. Sentence two.",
          "status: published",
          "sample: true",
          "---",
          "## Overview",
          "",
          "Far too short to publish.",
        ].join("\n"),
        "utf8",
      );

      const shortDataset = loadAndValidateSeedDirectory(tmpDir);
      expect(() => validateSeedCrossReferences(shortDataset)).toThrowError(
        /comparison-word-count/i,
      );
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("gates published cost copy, published per-vial notes, blend studies and per-vial slugs", () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-seed-s12a-"));
    try {
      mkdirSync(path.join(tmpDir, "peptides"), { recursive: true });

      const peptideFile = (
        slug: string,
        extra: string[],
        status = "published",
      ) =>
        [
          "---",
          `name: ${slug}`,
          `slug: ${slug}`,
          "category: Healing & recovery",
          "summary: Sample summary.",
          "mechanism: Sample mechanism.",
          "evidenceGrade: C",
          'routes: ["Subcutaneous injection"]',
          'halfLife: "Short"',
          "storageDry: Cold.",
          "storageMixed: Cold.",
          "wadaStatus: Prohibited",
          "legalStatus: research-only",
          `status: ${status}`,
          ...extra,
          "---",
          "## Overview",
          "",
          "Sample body copy.",
        ].join("\n");

      const write = (slug: string, extra: string[], status?: string) =>
        writeFileSync(
          path.join(tmpDir, "peptides", `${slug}.md`),
          peptideFile(slug, extra, status),
          "utf8",
        );

      // 1. A published per-vial entry under the word minimum is rejected.
      write("alpha", [
        "perVialNotes:",
        "  - vialMg: 5",
        "    status: published",
        "    metaDescription: Meta.",
        "    notes: Far too short.",
      ]);
      expect(() =>
        validateSeedCrossReferences(loadAndValidateSeedDirectory(tmpDir)),
      ).toThrowError(/5 mg page: Per-vial unique copy/i);

      // 2. The same entry left as a draft passes.
      write("alpha", [
        "perVialNotes:",
        "  - vialMg: 5",
        "    status: draft",
        "    notes: Far too short.",
      ]);
      expect(() =>
        validateSeedCrossReferences(loadAndValidateSeedDirectory(tmpDir)),
      ).not.toThrow();

      // 3. Cost copy with an unsourced price range is rejected.
      write("alpha", [
        "costNotes: |",
        "  ## Prices",
        "",
        "  Plain words.",
        "costMetaDescription: Meta.",
        "priceRanges:",
        "  - channel: List",
        "    lowUsd: 1",
        "    highUsd: 2",
        "    unit: per month",
        'priceCheckedDate: "2026-12-03"',
      ]);
      expect(() =>
        validateSeedCrossReferences(loadAndValidateSeedDirectory(tmpDir)),
      ).toThrowError(/cost-price-data|no named source/i);

      // 4. Cost copy on an unpublished peptide is not checked.
      write(
        "alpha",
        [
          "costNotes: |",
          "  ## Prices",
          "",
          "  Plain words.",
          "priceRanges:",
          "  - channel: List",
          "    lowUsd: 1",
          "    highUsd: 2",
          "    unit: per month",
          'priceCheckedDate: "2026-12-03"',
        ],
        "draft",
      );
      expect(() =>
        validateSeedCrossReferences(loadAndValidateSeedDirectory(tmpDir)),
      ).not.toThrow();

      // 5. Two peptides cannot produce the same per-vial URL slug:
      //    "x" with a 2.5 mg vial and "x-2" with a 5 mg vial both make "x-2-5".
      rmSync(path.join(tmpDir, "peptides", "alpha.md"));
      write("x", ["perVialNotes:", "  - vialMg: 2.5"]);
      write("x-2", ["perVialNotes:", "  - vialMg: 5"]);
      expect(() =>
        validateSeedCrossReferences(loadAndValidateSeedDirectory(tmpDir)),
      ).toThrowError(/page slug "x-2-5" is already used/i);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }

    // Blend referencing a missing study fails the dry run.
    const blendDir = mkdtempSync(path.join(os.tmpdir(), "mpg-seed-blend-"));
    try {
      mkdirSync(path.join(blendDir, "peptides"), { recursive: true });
      mkdirSync(path.join(blendDir, "blends"), { recursive: true });
      for (const slug of ["alpha", "beta"]) {
        writeFileSync(
          path.join(blendDir, "peptides", `${slug}.md`),
          [
            "---",
            `name: ${slug}`,
            `slug: ${slug}`,
            "category: Healing & recovery",
            "summary: Sample summary.",
            "mechanism: Sample mechanism.",
            "evidenceGrade: C",
            'routes: ["Subcutaneous injection"]',
            'halfLife: "Short"',
            "storageDry: Cold.",
            "storageMixed: Cold.",
            "wadaStatus: Prohibited",
            "legalStatus: research-only",
            "---",
            "Body.",
          ].join("\n"),
          "utf8",
        );
      }
      writeFileSync(
        path.join(blendDir, "blends", "mix.md"),
        [
          "---",
          "name: Mix",
          "slug: mix",
          "summary: A mix.",
          "components:",
          "  - peptide: alpha",
          "    mg: 5",
          "  - peptide: beta",
          "    mg: 5",
          "studies:",
          "  - no-such-study",
          "---",
          "## Notes",
          "",
          "Body.",
        ].join("\n"),
        "utf8",
      );
      expect(() =>
        validateSeedCrossReferences(loadAndValidateSeedDirectory(blendDir)),
      ).toThrowError(/study slug "no-such-study" does not exist/i);
    } finally {
      rmSync(blendDir, { recursive: true, force: true });
    }
  });
});
