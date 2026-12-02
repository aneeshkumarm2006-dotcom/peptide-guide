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

    // Every sample seed doc is explicitly marked sample: true (D2: no invented reviewer)
    for (const record of [
      ...dataset.peptides,
      ...dataset.goals,
      ...dataset.glossary,
      ...dataset.posts,
    ]) {
      expect(record.data.sample).toBe(true);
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
});
