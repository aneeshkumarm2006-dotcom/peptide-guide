import matter from "gray-matter";
import {
  extractUrlsFromLine,
  findTrackingParam,
  isAllowedSourceDomain,
  type ExtractedUrl,
} from "@/lib/content/outbound-links";
import {
  ALLOWED_SOURCE_DOMAINS,
  BANNED_AI_PHRASES,
  COUNTRY_REGION_CASE_INSENSITIVE,
  COUNTRY_REGION_CASE_SENSITIVE,
  CURE_OR_GUARANTEE_TERMS,
  WHERE_TO_BUY_TERMS,
  type BannedPhraseEntry,
} from "@/scripts/content/banned";
import {
  splitMarkdownFrontMatter,
  type JsonCollection,
  type MarkdownCollection,
} from "@/scripts/content/seed-files";

export {
  extractUrlsFromLine,
  findTrackingParam,
  isAllowedSourceDomain,
  type ExtractedUrl,
};

export type CopyLintSeverity = "error" | "warning";

export type CopyLintRuleId =
  | "banned-ai-phrase"
  | "em-dash-density"
  | "cure-or-guarantee"
  | "where-to-buy"
  | "non-source-link"
  | "tracking-param"
  | "country-or-region"
  | "hardcoded-count";

export interface CopyLintIssue {
  file: string;
  line: number;
  severity: CopyLintSeverity;
  rule: CopyLintRuleId;
  message: string;
  snippet: string;
}

export interface CompiledRulePattern {
  label: string;
  regex: RegExp;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Compiles an editable phrase entry into a whole-word/phrase RegExp.
 * Handles straight/curly apostrophes and hyphen/space flexibility automatically.
 */
export function compilePhraseEntry(
  entry: BannedPhraseEntry,
  caseSensitive = false,
): CompiledRulePattern {
  if (typeof entry !== "string") {
    const flags = entry.pattern.flags.includes("g")
      ? entry.pattern.flags
      : `${entry.pattern.flags}g`;
    return {
      label: entry.label,
      regex: new RegExp(entry.pattern.source, flags),
    };
  }

  const normalized = entry
    .trim()
    .split(/(\s+|-|['’])/)
    .map((part) => {
      if (/^\s+$/.test(part)) return "\\s+";
      if (part === "-") return "[\\s-]+";
      if (part === "'" || part === "’") return "['’]";
      return escapeRegExp(part);
    })
    .join("");

  const flags = caseSensitive ? "g" : "gi";
  return {
    label: entry,
    regex: new RegExp(`(?<![A-Za-z0-9])${normalized}(?![A-Za-z0-9])`, flags),
  };
}

const COMPILED_BANNED_AI = BANNED_AI_PHRASES.map((e) => compilePhraseEntry(e));
const COMPILED_CURE_GUARANTEE = CURE_OR_GUARANTEE_TERMS.map((e) =>
  compilePhraseEntry(e),
);
const COMPILED_WHERE_TO_BUY = WHERE_TO_BUY_TERMS.map((e) =>
  compilePhraseEntry(e),
);
const COMPILED_COUNTRY_SENSITIVE = COUNTRY_REGION_CASE_SENSITIVE.map((e) =>
  compilePhraseEntry(e, true),
);
const COMPILED_COUNTRY_INSENSITIVE = COUNTRY_REGION_CASE_INSENSITIVE.map((e) =>
  compilePhraseEntry(e, false),
);

const HARDCODED_COUNT_REGEX =
  /\b\d+\s+(?:peptides|goals|compounds|comparisons|guides|terms)\b/gi;

const FENCE_LINE_REGEX = /^\s*(`{3,}|~{3,})/;

/** Replaces URL spans on a line with spaces so URLs never trigger prose rules. */
function maskUrlSpans(line: string, urls: readonly ExtractedUrl[]): string {
  if (urls.length === 0) return line;
  const chars = line.split("");
  for (const { start, end } of urls) {
    for (let i = start; i < end && i < chars.length; i += 1) {
      chars[i] = " ";
    }
  }
  return chars.join("");
}

/** Creates a compact, readable snippet around a match offset on a single line. */
export function makeSnippet(line: string, matchStart: number, matchLen: number): string {
  const trimmedLine = line.replace(/\s+/g, " ").trim();
  if (trimmedLine.length <= 90) return trimmedLine;

  const contextStart = Math.max(0, matchStart - 30);
  const contextEnd = Math.min(line.length, matchStart + matchLen + 35);
  const slice = line.slice(contextStart, contextEnd).replace(/\s+/g, " ").trim();
  const prefix = contextStart > 0 ? "…" : "";
  const suffix = contextEnd < line.length ? "…" : "";
  return `${prefix}${slice}${suffix}`;
}

export interface TextFieldLintOptions {
  file: string;
  text: string;
  startLine?: number;
  /** True for citation titles, source names, or internal regulatory region metadata. */
  isCitationOrSourceName?: boolean;
  /** True for verbatim bibliographic metadata (study title/authors/journal) that must match published records. */
  isVerbatimBibliographic?: boolean;
  /** True for dedicated URL fields (only domain allowlist and tracking-param rules apply). */
  isUrlField?: boolean;
  /** Allowlist override for tests. */
  allowedSourceDomains?: readonly string[];
}

function checkUrlValue(
  file: string,
  line: number,
  rawUrl: string,
  lineText: string,
  matchStart: number,
  allowedSourceDomains: readonly string[],
): CopyLintIssue[] {
  const issues: CopyLintIssue[] = [];
  const normalizedUrl = rawUrl.startsWith("//") ? `https:${rawUrl}` : rawUrl;

  const trackingParam = findTrackingParam(normalizedUrl);
  if (trackingParam) {
    issues.push({
      file,
      line,
      severity: "error",
      rule: "tracking-param",
      message: `Disallowed tracking parameter "${trackingParam}" in URL`,
      snippet: makeSnippet(lineText, matchStart, rawUrl.length),
    });
  }

  if (/^https?:\/\//i.test(normalizedUrl)) {
    try {
      const parsed = new URL(normalizedUrl);
      if (!isAllowedSourceDomain(parsed.hostname, allowedSourceDomains)) {
        issues.push({
          file,
          line,
          severity: "error",
          rule: "non-source-link",
          message: `Outbound link domain "${parsed.hostname}" is not on the allowed source domain list`,
          snippet: makeSnippet(lineText, matchStart, rawUrl.length),
        });
      }
    } catch {
      issues.push({
        file,
        line,
        severity: "error",
        rule: "non-source-link",
        message: `Malformed outbound URL "${rawUrl}"`,
        snippet: makeSnippet(lineText, matchStart, rawUrl.length),
      });
    }
  }

  return issues;
}

function runPatternsOnLine(
  file: string,
  lineNumber: number,
  rawLine: string,
  maskedLine: string,
  patterns: readonly CompiledRulePattern[],
  rule: CopyLintRuleId,
  severity: CopyLintSeverity,
  messagePrefix: string,
): CopyLintIssue[] {
  const issues: CopyLintIssue[] = [];
  const seenOffsets = new Set<string>();

  for (const compiled of patterns) {
    compiled.regex.lastIndex = 0;
    for (const match of maskedLine.matchAll(compiled.regex)) {
      const index = match.index ?? 0;
      const key = `${rule}:${index}:${match[0].toLowerCase()}`;
      if (seenOffsets.has(key)) continue;
      seenOffsets.add(key);

      issues.push({
        file,
        line: lineNumber,
        severity,
        rule,
        message: `${messagePrefix}: "${match[0]}"`,
        snippet: makeSnippet(rawLine, index, match[0].length),
      });
    }
  }

  return issues;
}

/**
 * Lints a single text field (Markdown body or front-matter/JSON string value)
 * against all configured copy, link, tracking, country, count, and em-dash rules.
 */
export function lintTextField(options: TextFieldLintOptions): CopyLintIssue[] {
  const {
    file,
    text,
    startLine = 1,
    isCitationOrSourceName = false,
    isVerbatimBibliographic = false,
    isUrlField = false,
    allowedSourceDomains = ALLOWED_SOURCE_DOMAINS,
  } = options;

  if (!text || text.trim().length === 0) return [];

  if (isUrlField) {
    return checkUrlValue(
      file,
      startLine,
      text.trim(),
      text.trim(),
      0,
      allowedSourceDomains,
    );
  }

  const issues: CopyLintIssue[] = [];
  const lines = text.split(/\r?\n/);

  let activeFenceChar: "`" | "~" | null = null;
  let activeFenceLength = 0;

  // Paragraph em-dash tracking (reset on blank line, fence, or custom block delimiter).
  let paragraphEmDashCount = 0;
  let paragraphReported = false;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const rawLine = lines[idx]!;
    const lineNumber = startLine + idx;

    const fenceMatch = FENCE_LINE_REGEX.exec(rawLine);
    if (fenceMatch) {
      const fence = fenceMatch[1]!;
      const fenceChar = fence[0] as "`" | "~";
      if (activeFenceChar === null) {
        activeFenceChar = fenceChar;
        activeFenceLength = fence.length;
        paragraphEmDashCount = 0;
        paragraphReported = false;
        continue;
      }
      if (fenceChar === activeFenceChar && fence.length >= activeFenceLength) {
        activeFenceChar = null;
        activeFenceLength = 0;
        paragraphEmDashCount = 0;
        paragraphReported = false;
        continue;
      }
    }

    if (activeFenceChar !== null) continue;

    // 1. Check all URLs on the line (domain allowlist + tracking params).
    const urls = extractUrlsFromLine(rawLine);
    for (const urlItem of urls) {
      issues.push(
        ...checkUrlValue(
          file,
          lineNumber,
          urlItem.url,
          rawLine,
          urlItem.start,
          allowedSourceDomains,
        ),
      );
    }

    if (isVerbatimBibliographic) {
      continue;
    }

    // 2. Track paragraph em-dash density (> 1 em dash in a paragraph -> warning).
    const trimmed = rawLine.trim();
    if (
      trimmed.length === 0 ||
      /^:::$/.test(trimmed) ||
      /^:::(?:takeaways|callout)\b/i.test(trimmed) ||
      /^\{\{\s*calculator\b/i.test(trimmed) ||
      /^#{1,6}\s/.test(trimmed) ||
      /^\|[\s:|-]+\|$/.test(trimmed)
    ) {
      paragraphEmDashCount = 0;
      paragraphReported = false;
    } else {
      const maskedForDash = maskUrlSpans(rawLine, urls);
      for (let c = 0; c < maskedForDash.length; c += 1) {
        if (maskedForDash[c] === "\u2014") {
          paragraphEmDashCount += 1;
          if (paragraphEmDashCount > 1 && !paragraphReported) {
            paragraphReported = true;
            issues.push({
              file,
              line: lineNumber,
              severity: "warning",
              rule: "em-dash-density",
              message: "More than one em dash (—) in a single paragraph",
              snippet: makeSnippet(rawLine, c, 1),
            });
          }
        }
      }
    }

    // Mask URLs before prose checks so domain names/paths never trigger word rules.
    const maskedLine = maskUrlSpans(rawLine, urls);

    // 3. Banned AI words and phrases (error).
    issues.push(
      ...runPatternsOnLine(
        file,
        lineNumber,
        rawLine,
        maskedLine,
        COMPILED_BANNED_AI,
        "banned-ai-phrase",
        "error",
        "Banned AI word or phrase",
      ),
    );

    // 4. Cure or guarantee language (error).
    issues.push(
      ...runPatternsOnLine(
        file,
        lineNumber,
        rawLine,
        maskedLine,
        COMPILED_CURE_GUARANTEE,
        "cure-or-guarantee",
        "error",
        "Cure or guarantee language",
      ),
    );

    // 5. Where-to-buy / commercial wording (error).
    issues.push(
      ...runPatternsOnLine(
        file,
        lineNumber,
        rawLine,
        maskedLine,
        COMPILED_WHERE_TO_BUY,
        "where-to-buy",
        "error",
        "Where-to-buy wording",
      ),
    );

    // 6. Country or region names in body copy (error; exempt in citations/source names).
    if (!isCitationOrSourceName) {
      issues.push(
        ...runPatternsOnLine(
          file,
          lineNumber,
          rawLine,
          maskedLine,
          COMPILED_COUNTRY_SENSITIVE,
          "country-or-region",
          "error",
          "Country or region reference in copy",
        ),
      );
      issues.push(
        ...runPatternsOnLine(
          file,
          lineNumber,
          rawLine,
          maskedLine,
          COMPILED_COUNTRY_INSENSITIVE,
          "country-or-region",
          "error",
          "Country or region reference in copy",
        ),
      );
    }

    // 7. Hard-coded counts in body copy (error).
    HARDCODED_COUNT_REGEX.lastIndex = 0;
    for (const match of maskedLine.matchAll(HARDCODED_COUNT_REGEX)) {
      const index = match.index ?? 0;
      issues.push({
        file,
        line: lineNumber,
        severity: "error",
        rule: "hardcoded-count",
        message: `Hard-coded count in copy: "${match[0]}"`,
        snippet: makeSnippet(rawLine, index, match[0].length),
      });
    }
  }

  return issues;
}

type FieldPolicy =
  | "skip"
  | "url"
  | "verbatim-bibliographic"
  | "citation-or-source"
  | "prose";

const SKIP_FIELD_KEYS = new Set([
  "slug",
  "status",
  "evidenceGrade",
  "legalStatus",
  "type",
  "pmid",
  "doi",
  "publicId",
  "from",
  "to",
  "page",
  "date",
  "checkedDate",
  "publishedAt",
  "lastReviewed",
  "priceCheckedDate",
  "syringeType",
  "severity",
  "role",
  "licenceNumber",
  "peptide",
  "peptideA",
  "peptideB",
  "peptides",
  "goals",
  "relatedPeptides",
  "relatedGoals",
  "relatedComparisons",
  "relatedPosts",
  "related",
  "studies",
  "regulatoryEntry",
  "author",
  "reviewer",
  "field",
  "legalReviewStatus",
]);

const URL_FIELD_KEYS = new Set(["url", "sourceUrl", "licenceLookupUrl"]);

/** Determines how a structured YAML/JSON field path should be linted. */
export function classifyFieldPath(
  collection: MarkdownCollection | JsonCollection,
  pathSegments: readonly (string | number)[],
): FieldPolicy {
  const stringKeys = pathSegments.filter((seg): seg is string => typeof seg === "string");
  const leafKey = stringKeys[stringKeys.length - 1] ?? "";

  if (URL_FIELD_KEYS.has(leafKey)) return "url";
  if (SKIP_FIELD_KEYS.has(leafKey)) return "skip";

  if (
    collection === "studies" &&
    (leafKey === "title" ||
      leafKey === "authors" ||
      leafKey === "journal" ||
      leafKey === "shortName")
  ) {
    return "verbatim-bibliographic";
  }

  if (
    collection === "regulatory" &&
    (leafKey === "sourceTitle" || stringKeys[0] === "countryNotes")
  ) {
    return "citation-or-source";
  }

  if (
    collection === "peptides" &&
    leafKey === "citation" &&
    (stringKeys[0] === "labelDoses" ||
      stringKeys[0] === "studyDoseRanges" ||
      stringKeys[0] === "interactions" ||
      stringKeys[0] === "halfLifeData" ||
      stringKeys[0] === "mixedShelfLife")
  ) {
    return "citation-or-source";
  }

  // Names of the public sources behind a price range may carry a regulator's name.
  if (
    collection === "peptides" &&
    leafKey === "sourceLabel" &&
    stringKeys[0] === "priceRanges"
  ) {
    return "citation-or-source";
  }

  return "prose";
}

export interface JsonStringEntry {
  path: Array<string | number>;
  value: string;
  line: number;
}

/**
 * Minimal recursive-descent JSON string locator returning every string leaf
 * with its exact field path and 1-based line number in the JSON source.
 */
export function extractJsonStringEntries(rawJson: string): JsonStringEntry[] {
  const entries: JsonStringEntry[] = [];
  let pos = 0;
  let line = 1;
  const len = rawJson.length;

  function skipWhitespace(): void {
    while (pos < len) {
      const ch = rawJson[pos]!;
      if (ch === "\n") {
        line += 1;
        pos += 1;
      } else if (ch === " " || ch === "\t" || ch === "\r") {
        pos += 1;
      } else {
        break;
      }
    }
  }

  function readString(): { value: string; startLine: number } {
    const startLine = line;
    const startPos = pos;
    pos += 1; // skip opening '"'
    while (pos < len) {
      const ch = rawJson[pos]!;
      if (ch === "\\") {
        pos += 2;
        continue;
      }
      if (ch === '"') {
        pos += 1;
        break;
      }
      if (ch === "\n") line += 1;
      pos += 1;
    }
    const literal = rawJson.slice(startPos, pos);
    return { value: JSON.parse(literal) as string, startLine };
  }

  function readPrimitive(): void {
    while (pos < len) {
      const ch = rawJson[pos]!;
      if (
        ch === "," ||
        ch === "}" ||
        ch === "]" ||
        ch === " " ||
        ch === "\t" ||
        ch === "\r" ||
        ch === "\n"
      ) {
        break;
      }
      pos += 1;
    }
  }

  function parseValue(currentPath: Array<string | number>): void {
    skipWhitespace();
    if (pos >= len) return;

    const ch = rawJson[pos]!;
    if (ch === '"') {
      const str = readString();
      entries.push({ path: [...currentPath], value: str.value, line: str.startLine });
      return;
    }

    if (ch === "{") {
      pos += 1;
      skipWhitespace();
      if (rawJson[pos] === "}") {
        pos += 1;
        return;
      }
      while (pos < len) {
        skipWhitespace();
        if (rawJson[pos] !== '"') break;
        const key = readString().value;
        skipWhitespace();
        if (rawJson[pos] === ":") pos += 1;
        parseValue([...currentPath, key]);
        skipWhitespace();
        if (rawJson[pos] === ",") {
          pos += 1;
          continue;
        }
        if (rawJson[pos] === "}") {
          pos += 1;
          break;
        }
        break;
      }
      return;
    }

    if (ch === "[") {
      pos += 1;
      skipWhitespace();
      if (rawJson[pos] === "]") {
        pos += 1;
        return;
      }
      let index = 0;
      while (pos < len) {
        parseValue([...currentPath, index]);
        index += 1;
        skipWhitespace();
        if (rawJson[pos] === ",") {
          pos += 1;
          continue;
        }
        if (rawJson[pos] === "]") {
          pos += 1;
          break;
        }
        break;
      }
      return;
    }

    readPrimitive();
  }

  parseValue([]);
  return entries;
}

interface FrontMatterStringLeaf {
  path: Array<string | number>;
  value: string;
}

function collectObjectStringLeaves(
  value: unknown,
  currentPath: Array<string | number>,
  out: FrontMatterStringLeaf[],
): void {
  if (typeof value === "string") {
    out.push({ path: currentPath, value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      collectObjectStringLeaves(item, [...currentPath, index], out),
    );
    return;
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      collectObjectStringLeaves(v, [...currentPath, k], out);
    }
  }
}

/** Finds the closest 1-based line number of a front-matter value inside raw YAML lines. */
function locateFrontMatterLine(
  frontMatterLines: readonly string[],
  frontMatterStartLine: number,
  leafPath: readonly (string | number)[],
  value: string,
  cursor: { index: number },
): number {
  const firstLineOfValue = value.split(/\r?\n/)[0]?.trim() ?? "";
  const needle = firstLineOfValue.slice(0, Math.min(firstLineOfValue.length, 48));
  const lastKey = [...leafPath]
    .reverse()
    .find((seg): seg is string => typeof seg === "string");

  if (needle.length > 0) {
    for (let i = cursor.index; i < frontMatterLines.length; i += 1) {
      if (frontMatterLines[i]!.includes(needle)) {
        cursor.index = i;
        return frontMatterStartLine + i;
      }
    }
    for (let i = 0; i < frontMatterLines.length; i += 1) {
      if (frontMatterLines[i]!.includes(needle)) {
        return frontMatterStartLine + i;
      }
    }
  }

  if (lastKey) {
    const keyRegex = new RegExp(`^\\s*-?\\s*${escapeRegExp(lastKey)}\\s*:`);
    for (let i = cursor.index; i < frontMatterLines.length; i += 1) {
      if (keyRegex.test(frontMatterLines[i]!)) {
        cursor.index = i;
        return frontMatterStartLine + i;
      }
    }
    for (let i = 0; i < frontMatterLines.length; i += 1) {
      if (keyRegex.test(frontMatterLines[i]!)) {
        return frontMatterStartLine + i;
      }
    }
  }

  return frontMatterStartLine;
}

/** Lints a Markdown seed file (both YAML front matter fields and Markdown body). */
export function lintMarkdownFile(
  file: string,
  collection: MarkdownCollection,
  rawContent: string,
): CopyLintIssue[] {
  const issues: CopyLintIssue[] = [];
  const split = splitMarkdownFrontMatter(rawContent);

  if (split.hasFrontMatter) {
    const parsed = matter(rawContent);
    const frontMatterLines = split.frontMatterRaw.split(/\r?\n/);
    const leaves: FrontMatterStringLeaf[] = [];
    collectObjectStringLeaves(parsed.data, [], leaves);

    const cursor = { index: 0 };
    for (const leaf of leaves) {
      const policy = classifyFieldPath(collection, leaf.path);
      if (policy === "skip") continue;

      const line = locateFrontMatterLine(
        frontMatterLines,
        split.frontMatterStartLine,
        leaf.path,
        leaf.value,
        cursor,
      );

      issues.push(
        ...lintTextField({
          file,
          text: leaf.value,
          startLine: line,
          isUrlField: policy === "url",
          isVerbatimBibliographic: policy === "verbatim-bibliographic",
          isCitationOrSourceName: policy === "citation-or-source",
        }),
      );
    }
  }

  issues.push(
    ...lintTextField({
      file,
      text: split.body,
      startLine: split.bodyStartLine,
    }),
  );

  return issues;
}

/** Lints every string field in a JSON seed file with exact line numbers. */
export function lintJsonFile(
  file: string,
  collection: JsonCollection,
  rawJson: string,
): CopyLintIssue[] {
  const issues: CopyLintIssue[] = [];
  const entries = extractJsonStringEntries(rawJson);

  for (const entry of entries) {
    const policy = classifyFieldPath(collection, entry.path);
    if (policy === "skip") continue;

    issues.push(
      ...lintTextField({
        file,
        text: entry.value,
        startLine: entry.line,
        isUrlField: policy === "url",
        isVerbatimBibliographic: policy === "verbatim-bibliographic",
        isCitationOrSourceName: policy === "citation-or-source",
      }),
    );
  }

  return issues;
}

/** Formats copy-lint findings as an aligned report showing severity, file, line, rule, and snippet. */
export function formatCopyIssuesTable(issues: readonly CopyLintIssue[]): string {
  if (issues.length === 0) return "";

  const headers = {
    severity: "level",
    file: "file",
    line: "line",
    rule: "rule",
    snippet: "snippet",
  };

  const sevW = Math.max(
    headers.severity.length,
    ...issues.map((i) => i.severity.length),
  );
  const fileW = Math.max(headers.file.length, ...issues.map((i) => i.file.length));
  const lineW = Math.max(
    headers.line.length,
    ...issues.map((i) => String(i.line).length),
  );
  const ruleW = Math.max(headers.rule.length, ...issues.map((i) => i.rule.length));
  const snipW = Math.max(
    headers.snippet.length,
    ...issues.map((i) => i.snippet.length),
  );

  const row = (r: {
    severity: string;
    file: string;
    line: string;
    rule: string;
    snippet: string;
  }) =>
    `${r.severity.padEnd(sevW)} | ${r.file.padEnd(fileW)} | ${r.line.padStart(lineW)} | ${r.rule.padEnd(ruleW)} | ${r.snippet}`;

  const divider = `${"-".repeat(sevW)}-+-${"-".repeat(fileW)}-+-${"-".repeat(lineW)}-+-${"-".repeat(ruleW)}-+-${"-".repeat(Math.min(snipW, 60))}`;

  return [
    row(headers),
    divider,
    ...issues.map((i) =>
      row({
        severity: i.severity,
        file: i.file,
        line: String(i.line),
        rule: i.rule,
        snippet: `${i.message} :: ${i.snippet}`,
      }),
    ),
  ].join("\n");
}
