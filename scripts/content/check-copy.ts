import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  formatCopyIssuesTable,
  lintJsonFile,
  lintMarkdownFile,
  type CopyLintIssue,
} from "@/scripts/content/copy-rules";
import {
  listSeedJsonFiles,
  listSeedMarkdownFiles,
  readSeedText,
} from "@/scripts/content/seed-files";

export interface CheckCopyOptions {
  seedDir?: string;
}

export interface CheckCopyResult {
  issues: CopyLintIssue[];
  errors: CopyLintIssue[];
  warnings: CopyLintIssue[];
  filesScanned: number;
}

/**
 * Lints every Markdown and JSON seed file in `content-seed/` for banned AI phrases,
 * em-dash density, cure/guarantee claims, where-to-buy language, non-source links,
 * tracking parameters, country/region references, and hard-coded counts.
 */
export function checkCopy(options: CheckCopyOptions = {}): CheckCopyResult {
  const seedDir = options.seedDir ?? path.join(process.cwd(), "content-seed");
  const mdFiles = listSeedMarkdownFiles(seedDir);
  const jsonFiles = listSeedJsonFiles(seedDir);

  const issues: CopyLintIssue[] = [];

  for (const entry of mdFiles) {
    const raw = readSeedText(entry.filePath);
    issues.push(...lintMarkdownFile(entry.relativePath, entry.collection, raw));
  }

  for (const entry of jsonFiles) {
    const raw = readSeedText(entry.filePath);
    issues.push(...lintJsonFile(entry.relativePath, entry.collection, raw));
  }

  issues.sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.line !== b.line) return a.line - b.line;
    return a.rule.localeCompare(b.rule);
  });

  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");

  return {
    issues,
    errors,
    warnings,
    filesScanned: mdFiles.length + jsonFiles.length,
  };
}

function runCli(): void {
  const result = checkCopy();

  if (result.issues.length > 0) {
    const stream = result.errors.length > 0 ? console.error : console.warn;
    stream("\nCopy lint report:\n");
    stream(formatCopyIssuesTable(result.issues));
    stream(
      `\n${result.errors.length} error(s), ${result.warnings.length} warning(s) across ${result.filesScanned} seed file(s).`,
    );
  }

  if (result.errors.length > 0) {
    process.exit(1);
  }

  console.log(
    `Copy check passed: ${result.filesScanned} seed file(s) scanned (0 errors, ${result.warnings.length} warning(s)).`,
  );
}

const isMain = process.argv[1]
  ? path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url))
  : false;

if (isMain) {
  runCli();
}
