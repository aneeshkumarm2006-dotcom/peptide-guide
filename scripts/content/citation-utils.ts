import { createHash } from "node:crypto";

export const TITLE_SIMILARITY_THRESHOLD = 0.9;

export interface RemoteStudyMeta {
  title: string;
  year: number;
  /** Additional valid publication years (e.g. epub-ahead-of-print vs print year). */
  altYears?: number[];
  source: "ncbi" | "europepmc" | "crossref";
  fetchedAt: string;
}

export interface StudyRefRecord {
  filePath: string;
  slug: string;
  pmid: string | null;
  doi: string | null;
}

export interface MarkdownCitationMarker {
  id: string;
  raw: string;
  line: number;
}

export interface MarkdownCitationFile {
  filePath: string;
  body: string;
  bodyStartLine?: number;
}

export interface CitationIssue {
  file: string;
  id: string;
  problem: string;
}

const NAMED_HTML_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "-",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
};

/** Decodes common named and numeric HTML/XML entities returned by PubMed/Crossref. */
export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const codePoint = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }
    if (entity.startsWith("#")) {
      const codePoint = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }
    return NAMED_HTML_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/**
 * Normalizes a study title for case- and punctuation-insensitive comparison.
 * Strips inline HTML/XML tags, decodes entities, removes diacritics and apostrophes,
 * replaces other punctuation with spaces, and collapses whitespace.
 */
export function normalizeTitle(raw: string): string {
  return decodeHtmlEntities(raw.replace(/<[^>]+>/g, " "))
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Computes exact Levenshtein edit distance between two strings (O(min(m, n)) space). */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let shorter = a;
  let longer = b;
  if (a.length > b.length) {
    shorter = b;
    longer = a;
  }

  let prev = new Array<number>(shorter.length + 1);
  let curr = new Array<number>(shorter.length + 1);

  for (let j = 0; j <= shorter.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= longer.length; i += 1) {
    curr[0] = i;
    const longChar = longer.charCodeAt(i - 1);
    for (let j = 1; j <= shorter.length; j += 1) {
      const cost = longChar === shorter.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j]! + 1,
        curr[j - 1]! + 1,
        prev[j - 1]! + cost,
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[shorter.length]!;
}

/**
 * Returns normalized title similarity in [0, 1] using case- and
 * punctuation-insensitive Levenshtein ratio.
 */
export function computeTitleSimilarity(
  storedTitle: string,
  remoteTitle: string,
): number {
  const normA = normalizeTitle(storedTitle);
  const normB = normalizeTitle(remoteTitle);
  if (normA.length === 0 && normB.length === 0) return 1;
  if (normA.length === 0 || normB.length === 0) return 0;

  const distance = levenshteinDistance(normA, normB);
  const maxLen = Math.max(normA.length, normB.length);
  return 1 - distance / maxLen;
}

export function titlesMatch(
  storedTitle: string,
  remoteTitle: string,
  threshold = TITLE_SIMILARITY_THRESHOLD,
): { ok: boolean; similarity: number } {
  const similarity = computeTitleSimilarity(storedTitle, remoteTitle);
  return {
    ok: similarity >= threshold,
    similarity,
  };
}

/** Extracts the first plausible 4-digit publication year from a date string. */
export function extractYearFromDateString(
  value: string | number | null | undefined,
): number | null {
  if (typeof value === "number" && Number.isInteger(value)) {
    return value >= 1900 && value <= 2100 ? value : null;
  }
  if (typeof value !== "string") return null;
  const match = /\b(19\d{2}|20\d{2})\b/.exec(value);
  if (!match) return null;
  const year = Number.parseInt(match[1]!, 10);
  return year >= 1900 && year <= 2100 ? year : null;
}

/** Extracts year + title metadata from one NCBI E-utilities esummary item. */
export function extractNcbiStudyMeta(
  record: Record<string, unknown> | null | undefined,
  fetchedAt = new Date().toISOString(),
): RemoteStudyMeta | null {
  if (!record || typeof record !== "object") return null;
  if (typeof record.error === "string") return null;

  const title = typeof record.title === "string" ? record.title.trim() : "";
  if (!title) return null;

  const pubYear = extractYearFromDateString(record.pubdate as string | undefined);
  const sortYear = extractYearFromDateString(record.sortpubdate as string | undefined);
  const epubYear = extractYearFromDateString(record.epubdate as string | undefined);

  const primaryYear = pubYear ?? sortYear ?? epubYear;
  if (primaryYear === null) return null;

  const altYears = Array.from(
    new Set(
      [pubYear, sortYear, epubYear].filter(
        (y): y is number => y !== null && y !== primaryYear,
      ),
    ),
  );

  return {
    title,
    year: primaryYear,
    ...(altYears.length > 0 ? { altYears } : {}),
    source: "ncbi",
    fetchedAt,
  };
}

/** Extracts year + title metadata from one Europe PMC REST search result item. */
export function extractEuropePmcStudyMeta(
  record: Record<string, unknown> | null | undefined,
  fetchedAt = new Date().toISOString(),
): RemoteStudyMeta | null {
  if (!record || typeof record !== "object") return null;
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const pubYear = extractYearFromDateString(
    record.pubYear as string | number | undefined,
  );
  const firstPubYear = extractYearFromDateString(
    record.firstPublicationDate as string | undefined,
  );
  const primaryYear = pubYear ?? firstPubYear;
  if (!title || primaryYear === null) return null;

  const altYears =
    firstPubYear !== null && firstPubYear !== primaryYear ? [firstPubYear] : [];

  return {
    title,
    year: primaryYear,
    ...(altYears.length > 0 ? { altYears } : {}),
    source: "europepmc",
    fetchedAt,
  };
}

function extractCrossrefDatePartYear(field: unknown): number | null {
  if (!field || typeof field !== "object") return null;
  const dateParts = (field as { "date-parts"?: unknown })["date-parts"];
  if (!Array.isArray(dateParts) || dateParts.length === 0) return null;
  const first = dateParts[0];
  if (!Array.isArray(first) || first.length === 0) return null;
  return extractYearFromDateString(first[0] as number | string | undefined);
}

/** Extracts year + title metadata from a Crossref `/works/{doi}` message object. */
export function extractCrossrefStudyMeta(
  message: Record<string, unknown> | null | undefined,
  fetchedAt = new Date().toISOString(),
): RemoteStudyMeta | null {
  if (!message || typeof message !== "object") return null;

  const rawTitle = message.title;
  const baseTitle =
    Array.isArray(rawTitle) && typeof rawTitle[0] === "string"
      ? rawTitle[0].trim()
      : typeof rawTitle === "string"
        ? rawTitle.trim()
        : "";
  if (!baseTitle) return null;

  const rawSubtitle = message.subtitle;
  const subtitle =
    Array.isArray(rawSubtitle) && typeof rawSubtitle[0] === "string"
      ? rawSubtitle[0].trim()
      : typeof rawSubtitle === "string"
        ? rawSubtitle.trim()
        : "";

  const title =
    subtitle && !normalizeTitle(baseTitle).includes(normalizeTitle(subtitle))
      ? `${baseTitle}: ${subtitle}`
      : baseTitle;

  const printYear = extractCrossrefDatePartYear(message["published-print"]);
  const publishedYear = extractCrossrefDatePartYear(message.published);
  const issuedYear = extractCrossrefDatePartYear(message.issued);
  const onlineYear = extractCrossrefDatePartYear(message["published-online"]);

  const primaryYear = printYear ?? publishedYear ?? issuedYear ?? onlineYear;
  if (primaryYear === null) return null;

  const altYears = Array.from(
    new Set(
      [printYear, publishedYear, issuedYear, onlineYear].filter(
        (y): y is number => y !== null && y !== primaryYear,
      ),
    ),
  );

  return {
    title,
    year: primaryYear,
    ...(altYears.length > 0 ? { altYears } : {}),
    source: "crossref",
    fetchedAt,
  };
}

export function yearsMatch(
  storedYear: number,
  remote: Pick<RemoteStudyMeta, "year" | "altYears">,
): boolean {
  if (storedYear === remote.year) return true;
  return Array.isArray(remote.altYears) && remote.altYears.includes(storedYear);
}

/**
 * Strips scripts, styles, comments, and markup from HTML responses so snapshot
 * hashes track visible textual changes rather than volatile markup tokens.
 */
export function extractReadableText(rawBody: string, contentType = ""): string {
  const lowerType = contentType.toLowerCase();
  const looksLikeHtml =
    lowerType.includes("html") ||
    lowerType.includes("xml") ||
    /<!doctype\s+html|<html[\s>]/i.test(rawBody);

  if (!looksLikeHtml) {
    return rawBody.replace(/\s+/g, " ").trim();
  }

  const stripped = rawBody
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  return decodeHtmlEntities(stripped).replace(/\s+/g, " ").trim();
}

/** Returns a short 16-hex-character SHA-256 snapshot hash for change detection. */
export function computeSnapshotHash(input: string | Uint8Array): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 16);
}

export function chunkArray<T>(items: readonly T[], size: number): T[][] {
  if (size <= 0) {
    throw new RangeError("Chunk size must be positive");
  }
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Strips inline code spans on a single line while preserving character positions
 * for safe citation marker scanning.
 */
function maskInlineCode(line: string): string {
  return line.replace(/(`+)([^`]|(?!(?<!`)\1(?!`))`)*?\1/g, (match) =>
    " ".repeat(match.length),
  );
}

const CITATION_MARKER_REGEX = /\[\^([A-Za-z0-9][A-Za-z0-9._:/-]*)\]/g;
const FOOTNOTE_DEFINITION_LINE = /^\s*\[\^[^\]]+\]:/;
const FENCE_LINE_REGEX = /^\s*(`{3,}|~{3,})/;

/**
 * Extracts in-text Markdown citation markers such as `[^pmid-33567185]`,
 * `[^doi-10.1056/NEJMoa2032183]`, or `[^step-1-wilding-2021]`.
 * Ignores fenced code blocks, inline code spans, and footnote definition lines.
 */
export function extractMarkdownCitationMarkers(
  markdownBody: string,
  bodyStartLine = 1,
): MarkdownCitationMarker[] {
  const lines = markdownBody.split(/\r?\n/);
  const markers: MarkdownCitationMarker[] = [];

  let activeFenceChar: "`" | "~" | null = null;
  let activeFenceLength = 0;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const rawLine = lines[idx]!;
    const fenceMatch = FENCE_LINE_REGEX.exec(rawLine);

    if (fenceMatch) {
      const fence = fenceMatch[1]!;
      const fenceChar = fence[0] as "`" | "~";
      if (activeFenceChar === null) {
        activeFenceChar = fenceChar;
        activeFenceLength = fence.length;
        continue;
      }
      if (fenceChar === activeFenceChar && fence.length >= activeFenceLength) {
        activeFenceChar = null;
        activeFenceLength = 0;
        continue;
      }
    }

    if (activeFenceChar !== null) continue;
    if (FOOTNOTE_DEFINITION_LINE.test(rawLine)) continue;

    const cleanLine = maskInlineCode(rawLine);
    CITATION_MARKER_REGEX.lastIndex = 0;
    for (const match of cleanLine.matchAll(CITATION_MARKER_REGEX)) {
      const id = match[1]!;
      markers.push({
        id,
        raw: match[0],
        line: bodyStartLine + idx,
      });
    }
  }

  return markers;
}

/**
 * Resolves a citation marker ID (`pmid-12345678`, `doi-10.1056/...`, or study slug)
 * against the repository study registry.
 */
export function resolveCitationMarkerToStudy(
  markerId: string,
  studies: readonly StudyRefRecord[],
): StudyRefRecord | null {
  const trimmed = markerId.trim();
  const lower = trimmed.toLowerCase();

  if (lower.startsWith("pmid-")) {
    const pmid = trimmed.slice(5).trim();
    return studies.find((study) => study.pmid === pmid) ?? null;
  }

  if (lower.startsWith("doi-")) {
    const doi = trimmed.slice(4).trim().toLowerCase();
    return (
      studies.find((study) => study.doi?.trim().toLowerCase() === doi) ?? null
    );
  }

  return studies.find((study) => study.slug.toLowerCase() === lower) ?? null;
}

/**
 * Checks in-text Markdown citation markers against study entries in BOTH directions:
 * - Every Markdown `[^...]` marker must resolve to a study entry.
 * - Every study entry must be cited by at least one Markdown `[^...]` marker.
 */
export function findCitationOrphans(
  markdownFiles: readonly MarkdownCitationFile[],
  studies: readonly StudyRefRecord[],
): CitationIssue[] {
  const issues: CitationIssue[] = [];
  const citedStudySlugs = new Set<string>();

  for (const mdFile of markdownFiles) {
    const markers = extractMarkdownCitationMarkers(
      mdFile.body,
      mdFile.bodyStartLine ?? 1,
    );
    const seenUnresolvedInFile = new Set<string>();

    for (const marker of markers) {
      const resolved = resolveCitationMarkerToStudy(marker.id, studies);
      if (!resolved) {
        const dedupeKey = `${marker.line}:${marker.id}`;
        if (!seenUnresolvedInFile.has(dedupeKey)) {
          seenUnresolvedInFile.add(dedupeKey);
          issues.push({
            file: mdFile.filePath,
            id: `${marker.raw} (line ${marker.line})`,
            problem: "In-text citation marker does not resolve to any study entry",
          });
        }
      } else {
        citedStudySlugs.add(resolved.slug);
      }
    }
  }

  for (const study of studies) {
    if (!citedStudySlugs.has(study.slug)) {
      const suggestedMarker = study.pmid
        ? `[^pmid-${study.pmid}]`
        : study.doi
          ? `[^doi-${study.doi}]`
          : `[^${study.slug}]`;
      issues.push({
        file: study.filePath,
        id: study.pmid ? `pmid-${study.pmid}` : study.slug,
        problem: `Orphan study: never cited by any in-text Markdown marker (expected e.g. ${suggestedMarker})`,
      });
    }
  }

  return issues;
}

/** Formats citation verification failures into a clean aligned table (file, id, problem). */
export function formatCitationIssuesTable(
  issues: readonly CitationIssue[],
): string {
  if (issues.length === 0) return "";

  const headers = { file: "file", id: "id", problem: "problem" };
  const fileWidth = Math.max(
    headers.file.length,
    ...issues.map((i) => i.file.length),
  );
  const idWidth = Math.max(headers.id.length, ...issues.map((i) => i.id.length));
  const problemWidth = Math.max(
    headers.problem.length,
    ...issues.map((i) => i.problem.length),
  );

  const formatRow = (row: { file: string; id: string; problem: string }) =>
    `${row.file.padEnd(fileWidth)} | ${row.id.padEnd(idWidth)} | ${row.problem}`;

  const divider = `${"-".repeat(fileWidth)}-+-${"-".repeat(idWidth)}-+-${"-".repeat(problemWidth)}`;

  return [formatRow(headers), divider, ...issues.map(formatRow)].join("\n");
}
