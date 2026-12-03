import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const MARKDOWN_COLLECTIONS = [
  "peptides",
  "blends",
  "goals",
  "comparisons",
  "glossary",
  "posts",
  "pages",
  "alternatives",
] as const;

export const JSON_COLLECTIONS = [
  "studies",
  "regulatory",
  "people",
  "corrections",
  "redirects",
] as const;

export type MarkdownCollection = (typeof MARKDOWN_COLLECTIONS)[number];
export type JsonCollection = (typeof JSON_COLLECTIONS)[number];

export interface SeedFileEntry<TCollection extends string = string> {
  collection: TCollection;
  filePath: string;
  relativePath: string;
}

export interface SplitMarkdownResult {
  hasFrontMatter: boolean;
  frontMatterRaw: string;
  frontMatterStartLine: number;
  body: string;
  bodyStartLine: number;
}

/** Formats a file path relative to a base directory using forward slashes for consistent reports. */
export function toPosixRelative(filePath: string, baseDir: string): string {
  const rel = path.relative(baseDir, filePath);
  return (rel || path.basename(filePath)).split(path.sep).join("/");
}

function listCollectionFiles<TCollection extends string>(
  seedDir: string,
  collections: readonly TCollection[],
  ext: ".md" | ".json",
): SeedFileEntry<TCollection>[] {
  const entries: SeedFileEntry<TCollection>[] = [];

  for (const collection of collections) {
    const dirPath = path.join(seedDir, collection);
    if (!existsSync(dirPath)) continue;

    const files = readdirSync(dirPath, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(ext))
      .map((entry) => path.join(dirPath, entry.name))
      .sort((a, b) => a.localeCompare(b));

    for (const filePath of files) {
      entries.push({
        collection,
        filePath,
        relativePath: toPosixRelative(filePath, seedDir),
      });
    }
  }

  return entries;
}

export function listSeedMarkdownFiles(
  seedDir: string,
): SeedFileEntry<MarkdownCollection>[] {
  return listCollectionFiles(seedDir, MARKDOWN_COLLECTIONS, ".md");
}

export function listSeedJsonFiles(
  seedDir: string,
): SeedFileEntry<JsonCollection>[] {
  return listCollectionFiles(seedDir, JSON_COLLECTIONS, ".json");
}

/**
 * Splits a Markdown file into YAML front matter and body while preserving exact
 * 1-based line numbers for both regions.
 */
export function splitMarkdownFrontMatter(raw: string): SplitMarkdownResult {
  const normalized = raw.replace(/^\uFEFF/, "");
  const lines = normalized.split(/\r?\n/);

  if (lines.length === 0 || !/^---[ \t]*$/.test(lines[0]!)) {
    return {
      hasFrontMatter: false,
      frontMatterRaw: "",
      frontMatterStartLine: 1,
      body: normalized,
      bodyStartLine: 1,
    };
  }

  for (let i = 1; i < lines.length; i += 1) {
    if (/^(?:---|\.\.\.)[ \t]*$/.test(lines[i]!)) {
      return {
        hasFrontMatter: true,
        frontMatterRaw: lines.slice(1, i).join("\n"),
        frontMatterStartLine: 2,
        body: lines.slice(i + 1).join("\n"),
        bodyStartLine: i + 2,
      };
    }
  }

  return {
    hasFrontMatter: false,
    frontMatterRaw: "",
    frontMatterStartLine: 1,
    body: normalized,
    bodyStartLine: 1,
  };
}

export function readSeedText(filePath: string): string {
  return readFileSync(filePath, "utf8");
}
