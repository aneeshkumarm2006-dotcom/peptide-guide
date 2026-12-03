import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { z } from "zod";
import { checkPeptideExtraPages } from "@/lib/admin/peptide-publish";
import {
  canonicalComparisonSlug,
  evaluateComparisonPublishability,
} from "@/lib/compare/comparison-helpers";
import { countWords } from "@/lib/data/formatters";
import { perVialSlug } from "@/lib/peptides/per-vial";
import {
  ALTERNATIVES_MIN_WORDS,
  alternativeSeedSchema,
  blendSeedSchema,
  comparisonSeedSchema,
  correctionSeedSchema,
  glossaryTermSeedSchema,
  goalSeedSchema,
  peptideSeedSchema,
  personSeedSchema,
  postSeedSchema,
  redirectSeedSchema,
  regulatoryEntrySeedSchema,
  sitePageSeedSchema,
  studySeedSchema,
  type AlternativeSeedInput,
  type BlendSeedInput,
  type ComparisonSeedInput,
  type CorrectionInput,
  type GlossaryTermSeedInput,
  type GoalSeedInput,
  type PeptideSeedInput,
  type PersonSeedInput,
  type PostSeedInput,
  type RedirectInput,
  type RegulatoryEntrySeedInput,
  type SitePageSeedInput,
  type StudySeedInput,
} from "@/lib/schemas/index";

export interface SeedRecord<T> {
  filePath: string;
  data: T;
}

export interface SeedDataset {
  people: SeedRecord<PersonSeedInput>[];
  studies: SeedRecord<StudySeedInput>[];
  peptides: SeedRecord<PeptideSeedInput>[];
  regulatory: SeedRecord<RegulatoryEntrySeedInput>[];
  goals: SeedRecord<GoalSeedInput>[];
  blends: SeedRecord<BlendSeedInput>[];
  comparisons: SeedRecord<ComparisonSeedInput>[];
  glossary: SeedRecord<GlossaryTermSeedInput>[];
  posts: SeedRecord<PostSeedInput>[];
  pages: SeedRecord<SitePageSeedInput>[];
  alternatives: SeedRecord<AlternativeSeedInput>[];
  corrections: SeedRecord<CorrectionInput>[];
  redirects: SeedRecord<RedirectInput>[];
}

export class SeedValidationError extends Error {
  public readonly filePath: string;
  public readonly issues: string[];

  constructor(filePath: string, issues: string[]) {
    super(
      `Seed validation failed in ${filePath}:\n${issues.map((issue) => `  - ${issue}`).join("\n")}`,
    );
    this.name = "SeedValidationError";
    this.filePath = filePath;
    this.issues = issues;
  }
}

function formatZodIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const loc = issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return `${loc}: ${issue.message}`;
  });
}

function listFiles(dirPath: string, ext: ".md" | ".json"): string[] {
  if (!existsSync(dirPath)) return [];
  return readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(ext))
    .map((entry) => path.join(dirPath, entry.name))
    .sort((a, b) => a.localeCompare(b));
}

function parseMarkdownFile<TSchema extends z.ZodType>(
  filePath: string,
  schema: TSchema,
  bodyField: "body" | "notes",
): SeedRecord<z.infer<TSchema>> {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch (error) {
    throw new SeedValidationError(filePath, [
      `Could not read file: ${error instanceof Error ? error.message : String(error)}`,
    ]);
  }

  let parsedMatter: matter.GrayMatterFile<string>;
  try {
    parsedMatter = matter(raw);
  } catch (error) {
    throw new SeedValidationError(filePath, [
      `Invalid YAML front matter: ${error instanceof Error ? error.message : String(error)}`,
    ]);
  }

  const candidate = {
    ...(parsedMatter.data as Record<string, unknown>),
    [bodyField]: parsedMatter.content.trim(),
  };

  const result = schema.safeParse(candidate);
  if (!result.success) {
    throw new SeedValidationError(filePath, formatZodIssues(result.error));
  }

  return { filePath, data: result.data };
}

function parseJsonFile<TSchema extends z.ZodType>(
  filePath: string,
  schema: TSchema,
): SeedRecord<z.infer<TSchema>> {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch (error) {
    throw new SeedValidationError(filePath, [
      `Could not read file: ${error instanceof Error ? error.message : String(error)}`,
    ]);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch (error) {
    throw new SeedValidationError(filePath, [
      `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
    ]);
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    throw new SeedValidationError(filePath, formatZodIssues(result.error));
  }

  return { filePath, data: result.data };
}

function assertUniqueKeys<T>(
  records: readonly SeedRecord<T>[],
  getKey: (item: T) => string,
  label: string,
): void {
  const seen = new Map<string, string>();
  for (const record of records) {
    const key = getKey(record.data);
    const previous = seen.get(key);
    if (previous) {
      throw new SeedValidationError(record.filePath, [
        `Duplicate ${label} "${key}" (already defined in ${previous})`,
      ]);
    }
    seen.set(key, record.filePath);
  }
}

function assertUniqueOptionalKeys<T>(
  records: readonly SeedRecord<T>[],
  getKey: (item: T) => string | null | undefined,
  label: string,
): void {
  const seen = new Map<string, string>();
  for (const record of records) {
    const rawKey = getKey(record.data);
    if (!rawKey) continue;
    const key = rawKey.trim().toLowerCase();
    if (!key) continue;
    const previous = seen.get(key);
    if (previous) {
      throw new SeedValidationError(record.filePath, [
        `Duplicate ${label} "${rawKey}" (already defined in ${previous})`,
      ]);
    }
    seen.set(key, record.filePath);
  }
}

export interface SeedDatasetSummary {
  people: number;
  studies: number;
  peptides: number;
  regulatory: number;
  goals: number;
  blends: number;
  comparisons: number;
  glossary: number;
  posts: number;
  pages: number;
  alternatives: number;
  corrections: number;
  redirects: number;
}

export function summarizeSeedDataset(dataset: SeedDataset): SeedDatasetSummary {
  return {
    people: dataset.people.length,
    studies: dataset.studies.length,
    peptides: dataset.peptides.length,
    regulatory: dataset.regulatory.length,
    goals: dataset.goals.length,
    blends: dataset.blends.length,
    comparisons: dataset.comparisons.length,
    glossary: dataset.glossary.length,
    posts: dataset.posts.length,
    pages: dataset.pages.length,
    alternatives: dataset.alternatives.length,
    corrections: dataset.corrections.length,
    redirects: dataset.redirects.length,
  };
}

function assertRefExists(
  slug: string | null | undefined,
  knownSlugs: ReadonlySet<string>,
  targetName: string,
  filePath: string,
  field: string,
): void {
  if (!slug) return;
  if (!knownSlugs.has(slug)) {
    throw new SeedValidationError(filePath, [
      `${field}: referenced ${targetName} slug "${slug}" does not exist in content-seed/`,
    ]);
  }
}

function assertRefListExists(
  slugs: readonly string[],
  knownSlugs: ReadonlySet<string>,
  targetName: string,
  filePath: string,
  field: string,
): void {
  for (const slug of slugs) {
    assertRefExists(slug, knownSlugs, targetName, filePath, field);
  }
}

/**
 * Validates that every cross-collection slug reference resolves within the
 * loaded `SeedDataset` without connecting to MongoDB (used by `--dry-run`).
 */
export function validateSeedCrossReferences(dataset: SeedDataset): void {
  const personSlugs = new Set(dataset.people.map((r) => r.data.slug));
  const studySlugs = new Set(dataset.studies.map((r) => r.data.slug));
  const peptideSlugs = new Set(dataset.peptides.map((r) => r.data.slug));
  const regulatorySlugs = new Set(dataset.regulatory.map((r) => r.data.slug));
  const goalSlugs = new Set(dataset.goals.map((r) => r.data.slug));
  const comparisonSlugs = new Set(dataset.comparisons.map((r) => r.data.slug));
  const glossarySlugs = new Set(dataset.glossary.map((r) => r.data.slug));
  const postSlugs = new Set(dataset.posts.map((r) => r.data.slug));

  for (const { filePath, data } of dataset.regulatory) {
    assertRefExists(data.peptide, peptideSlugs, "peptide", filePath, "peptide");
  }

  for (const { filePath, data } of dataset.blends) {
    data.components.forEach((component, idx) => {
      assertRefExists(
        component.peptide,
        peptideSlugs,
        "peptide",
        filePath,
        `components[${idx}].peptide`,
      );
    });
    assertRefListExists(data.studies, studySlugs, "study", filePath, "studies");
    assertRefExists(data.author, personSlugs, "person", filePath, "author");
    assertRefExists(data.reviewer, personSlugs, "person", filePath, "reviewer");
  }

  for (const { filePath, data } of dataset.comparisons) {
    assertRefExists(data.peptideA, peptideSlugs, "peptide", filePath, "peptideA");
    assertRefExists(data.peptideB, peptideSlugs, "peptide", filePath, "peptideB");

    const expectedSlug = canonicalComparisonSlug(data.peptideA, data.peptideB);
    if (data.slug !== expectedSlug) {
      throw new SeedValidationError(filePath, [
        `slug: comparison slug "${data.slug}" must use canonical alphabetical order "${expectedSlug}"`,
      ]);
    }

    if (data.status === "published") {
      const publishability = evaluateComparisonPublishability({
        title: data.title,
        metaDescription: data.metaDescription,
        verdictSummary: data.verdictSummary,
        body: data.body,
        faqs: data.faqs,
        reviewer: data.reviewer,
        lastReviewed: data.lastReviewed,
      });
      if (!publishability.canPublish) {
        throw new SeedValidationError(
          filePath,
          publishability.checklist.blockers.map(
            (blocker) => `${blocker.id}: ${blocker.message}`,
          ),
        );
      }
    }

    assertRefListExists(
      data.relatedComparisons,
      comparisonSlugs,
      "comparison",
      filePath,
      "relatedComparisons",
    );
    assertRefExists(data.author, personSlugs, "person", filePath, "author");
    assertRefExists(data.reviewer, personSlugs, "person", filePath, "reviewer");
  }

  for (const { filePath, data } of dataset.studies) {
    assertRefListExists(data.peptides, peptideSlugs, "peptide", filePath, "peptides");
  }

  for (const { filePath, data } of dataset.alternatives) {
    assertRefExists(data.peptide, peptideSlugs, "peptide", filePath, "peptide");
    // Same bar as the 600-word rule on comparisons: no thin pages go live.
    if (data.status === "published") {
      const words = countWords(data.body);
      if (words < ALTERNATIVES_MIN_WORDS) {
        throw new SeedValidationError(filePath, [
          `body: a published alternatives page needs at least ${ALTERNATIVES_MIN_WORDS} words of prose (has ${words})`,
        ]);
      }
    }
  }

  const perVialSlugOwners = new Map<string, string>();
  for (const { filePath, data } of dataset.peptides) {
    // Extra pages: a published peptide's cost copy and published per-vial entries must pass their checklists.
    if (data.status === "published") {
      const blockers = checkPeptideExtraPages(data).filter(
        (check) => check.status === "fail",
      );
      if (blockers.length > 0) {
        throw new SeedValidationError(
          filePath,
          blockers.map((check) => `${check.label}: ${check.message}`),
        );
      }
    }
    for (const entry of data.perVialNotes) {
      const urlSlug = perVialSlug(data.slug, entry.vialMg);
      const owner = perVialSlugOwners.get(urlSlug);
      if (owner) {
        throw new SeedValidationError(filePath, [
          `perVialNotes: the page slug "${urlSlug}" is already used by ${owner}`,
        ]);
      }
      perVialSlugOwners.set(urlSlug, filePath);
    }

    assertRefExists(
      data.regulatoryEntry,
      regulatorySlugs,
      "regulatory entry",
      filePath,
      "regulatoryEntry",
    );
    assertRefListExists(data.goals, goalSlugs, "goal", filePath, "goals");
    assertRefListExists(
      data.relatedPeptides,
      peptideSlugs,
      "peptide",
      filePath,
      "relatedPeptides",
    );
    assertRefListExists(data.studies, studySlugs, "study", filePath, "studies");
    assertRefExists(data.author, personSlugs, "person", filePath, "author");
    assertRefExists(data.reviewer, personSlugs, "person", filePath, "reviewer");
  }

  for (const { filePath, data } of dataset.goals) {
    assertRefListExists(data.peptides, peptideSlugs, "peptide", filePath, "peptides");
    assertRefListExists(
      data.relatedGoals,
      goalSlugs,
      "goal",
      filePath,
      "relatedGoals",
    );
    assertRefExists(data.author, personSlugs, "person", filePath, "author");
    assertRefExists(data.reviewer, personSlugs, "person", filePath, "reviewer");
  }

  for (const { filePath, data } of dataset.glossary) {
    assertRefListExists(
      data.related,
      glossarySlugs,
      "glossary term",
      filePath,
      "related",
    );
    assertRefExists(data.author, personSlugs, "person", filePath, "author");
    assertRefExists(data.reviewer, personSlugs, "person", filePath, "reviewer");
  }

  for (const { filePath, data } of dataset.posts) {
    assertRefExists(data.author, personSlugs, "person", filePath, "author");
    assertRefExists(data.reviewer, personSlugs, "person", filePath, "reviewer");
    assertRefListExists(
      data.relatedPeptides,
      peptideSlugs,
      "peptide",
      filePath,
      "relatedPeptides",
    );
    assertRefListExists(data.relatedPosts, postSlugs, "post", filePath, "relatedPosts");
    assertRefListExists(data.studies, studySlugs, "study", filePath, "studies");
  }
}

/**
 * Reads and Zod-validates every file in `content-seed/`.
 * Throws `SeedValidationError` naming the offending file on any malformed input.
 */
export function loadAndValidateSeedDirectory(
  seedDir = path.join(process.cwd(), "content-seed"),
): SeedDataset {
  const people = listFiles(path.join(seedDir, "people"), ".json").map((f) =>
    parseJsonFile(f, personSeedSchema),
  );
  const studies = listFiles(path.join(seedDir, "studies"), ".json").map((f) =>
    parseJsonFile(f, studySeedSchema),
  );
  const peptides = listFiles(path.join(seedDir, "peptides"), ".md").map((f) =>
    parseMarkdownFile(f, peptideSeedSchema, "body"),
  );
  const regulatory = listFiles(path.join(seedDir, "regulatory"), ".json").map(
    (f) => parseJsonFile(f, regulatoryEntrySeedSchema),
  );
  const goals = listFiles(path.join(seedDir, "goals"), ".md").map((f) =>
    parseMarkdownFile(f, goalSeedSchema, "body"),
  );
  const blends = listFiles(path.join(seedDir, "blends"), ".md").map((f) =>
    parseMarkdownFile(f, blendSeedSchema, "notes"),
  );
  const comparisons = listFiles(path.join(seedDir, "comparisons"), ".md").map(
    (f) => parseMarkdownFile(f, comparisonSeedSchema, "body"),
  );
  const glossary = listFiles(path.join(seedDir, "glossary"), ".md").map((f) =>
    parseMarkdownFile(f, glossaryTermSeedSchema, "body"),
  );
  const posts = listFiles(path.join(seedDir, "posts"), ".md").map((f) =>
    parseMarkdownFile(f, postSeedSchema, "body"),
  );
  const pages = listFiles(path.join(seedDir, "pages"), ".md").map((f) =>
    parseMarkdownFile(f, sitePageSeedSchema, "body"),
  );
  const alternatives = listFiles(path.join(seedDir, "alternatives"), ".md").map(
    (f) => parseMarkdownFile(f, alternativeSeedSchema, "body"),
  );
  const corrections = listFiles(path.join(seedDir, "corrections"), ".json").map(
    (f) => parseJsonFile(f, correctionSeedSchema),
  );
  const redirects = listFiles(path.join(seedDir, "redirects"), ".json").map(
    (f) => parseJsonFile(f, redirectSeedSchema),
  );

  assertUniqueKeys(people, (r) => r.slug, "person slug");
  assertUniqueKeys(studies, (r) => r.slug, "study slug");
  assertUniqueOptionalKeys(studies, (r) => r.pmid, "study PMID");
  assertUniqueOptionalKeys(studies, (r) => r.doi, "study DOI");
  assertUniqueKeys(peptides, (r) => r.slug, "peptide slug");
  assertUniqueKeys(regulatory, (r) => r.slug, "regulatory slug");
  assertUniqueKeys(regulatory, (r) => r.peptide, "regulatory peptide");
  assertUniqueKeys(goals, (r) => r.slug, "goal slug");
  assertUniqueKeys(blends, (r) => r.slug, "blend slug");
  assertUniqueKeys(comparisons, (r) => r.slug, "comparison slug");
  assertUniqueKeys(glossary, (r) => r.slug, "glossary slug");
  assertUniqueKeys(posts, (r) => r.slug, "post slug");
  assertUniqueKeys(pages, (r) => r.slug, "page slug");
  assertUniqueKeys(alternatives, (r) => r.peptide, "alternatives peptide");
  assertUniqueKeys(corrections, (r) => r.slug, "correction slug");
  assertUniqueKeys(redirects, (r) => r.from, "redirect source path");

  return {
    people,
    studies,
    peptides,
    regulatory,
    goals,
    blends,
    comparisons,
    glossary,
    posts,
    pages,
    alternatives,
    corrections,
    redirects,
  };
}
