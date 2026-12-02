import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadAndValidateSeedDirectory,
  type SeedDataset,
} from "@/scripts/seed/loader";
import {
  TITLE_SIMILARITY_THRESHOLD,
  chunkArray,
  computeSnapshotHash,
  extractCrossrefStudyMeta,
  extractEuropePmcStudyMeta,
  extractNcbiStudyMeta,
  extractReadableText,
  findCitationOrphans,
  formatCitationIssuesTable,
  titlesMatch,
  yearsMatch,
  type CitationIssue,
  type MarkdownCitationFile,
  type RemoteStudyMeta,
  type StudyRefRecord,
} from "@/scripts/content/citation-utils";
import {
  listSeedMarkdownFiles,
  readSeedText,
  splitMarkdownFrontMatter,
  toPosixRelative,
} from "@/scripts/content/seed-files";

export const POLITE_USER_AGENT = "MyPeptideGuide-dev (mailto:none)";
export const NCBI_ESUMMARY_BASE =
  "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi";
export const EUROPE_PMC_SEARCH_BASE =
  "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
export const CROSSREF_WORKS_BASE = "https://api.crossref.org/works";

export const NCBI_BATCH_SIZE = 200;
/** Minimum ms between NCBI requests so throughput stays strictly <= 3 req/s. */
export const NCBI_MIN_INTERVAL_MS = 350;
export const EUROPE_PMC_BATCH_SIZE = 50;
export const CROSSREF_MIN_INTERVAL_MS = 150;
export const DEFAULT_FETCH_TIMEOUT_MS = 15_000;

export interface CachedUrlMeta {
  status: number;
  finalUrl: string;
  snapshotHash: string;
  previousHash?: string | null;
  fetchedAt: string;
}

export interface CitationCache {
  version: 1;
  pmids: Record<string, RemoteStudyMeta>;
  dois: Record<string, RemoteStudyMeta>;
  urls: Record<string, CachedUrlMeta>;
}

export interface VerifyCitationsOptions {
  seedDir?: string;
  cachePath?: string;
  refresh?: boolean;
  titleSimilarityThreshold?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

export interface VerifyCitationsResult {
  issues: CitationIssue[];
  changedUrls: Array<{ url: string; previousHash: string; newHash: string }>;
  notes: string[];
  stats: {
    studiesChecked: number;
    pmidsVerified: number;
    doisVerified: number;
    regulatoryUrlsVerified: number;
    markdownFilesScanned: number;
    cacheHits: number;
    networkRequests: number;
  };
}

function createEmptyCache(): CitationCache {
  return {
    version: 1,
    pmids: {},
    dois: {},
    urls: {},
  };
}

export function loadCitationCache(cachePath: string): CitationCache {
  if (!existsSync(cachePath)) {
    return createEmptyCache();
  }
  try {
    const parsed = JSON.parse(readFileSync(cachePath, "utf8")) as Partial<CitationCache>;
    if (parsed && parsed.version === 1) {
      return {
        version: 1,
        pmids: parsed.pmids && typeof parsed.pmids === "object" ? parsed.pmids : {},
        dois: parsed.dois && typeof parsed.dois === "object" ? parsed.dois : {},
        urls: parsed.urls && typeof parsed.urls === "object" ? parsed.urls : {},
      };
    }
  } catch {
    // Ignore malformed cache and rebuild cleanly.
  }
  return createEmptyCache();
}

export function saveCitationCache(cachePath: string, cache: CitationCache): void {
  const dir = path.dirname(cachePath);
  mkdirSync(dir, { recursive: true });
  writeFileSync(cachePath, `${JSON.stringify(cache, null, 2)}\n`, "utf8");
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeDoiKey(doi: string): string {
  return doi.trim().toLowerCase();
}

function encodeDoiPath(doi: string): string {
  return doi
    .trim()
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

interface PmidBatchFetchOutcome {
  found: Map<string, RemoteStudyMeta>;
  transportError?: string;
  usedFallback?: boolean;
  requestsMade: number;
}

/**
 * Fetches PMID metadata in batches of up to 200 via NCBI E-utilities esummary
 * at most 3 requests/second. Falls back to Europe PMC (official PubMed mirror)
 * ONLY if NCBI fails at the DNS/transport/timeout/5xx level.
 */
async function fetchPmidsMetadata(
  pmids: readonly string[],
  fetchImpl: typeof fetch,
  sleepImpl: (ms: number) => Promise<void>,
  timeoutMs: number,
): Promise<PmidBatchFetchOutcome> {
  const found = new Map<string, RemoteStudyMeta>();
  const batches = chunkArray(pmids, NCBI_BATCH_SIZE);
  let requestsMade = 0;
  let lastNcbiStart = 0;
  let ncbiTransportFailure: string | null = null;

  for (let i = 0; i < batches.length; i += 1) {
    const batch = batches[i]!;
    if (i > 0) {
      const elapsed = Date.now() - lastNcbiStart;
      if (elapsed < NCBI_MIN_INTERVAL_MS) {
        await sleepImpl(NCBI_MIN_INTERVAL_MS - elapsed);
      }
    }
    lastNcbiStart = Date.now();
    requestsMade += 1;

    const url = `${NCBI_ESUMMARY_BASE}?db=pubmed&retmode=json&id=${encodeURIComponent(batch.join(","))}`;
    try {
      const response = await fetchWithTimeout(
        fetchImpl,
        url,
        {
          headers: {
            "User-Agent": POLITE_USER_AGENT,
            Accept: "application/json",
          },
        },
        timeoutMs,
      );

      if (response.status >= 500 || response.status === 429) {
        ncbiTransportFailure = `NCBI E-utilities returned HTTP ${response.status}`;
        break;
      }

      if (!response.ok) {
        return {
          found,
          transportError: `NCBI E-utilities returned HTTP ${response.status}`,
          requestsMade,
        };
      }

      const payload = (await response.json()) as {
        result?: Record<string, unknown>;
      };
      const resultMap = payload.result;
      if (!resultMap || typeof resultMap !== "object") {
        ncbiTransportFailure = "NCBI E-utilities returned an unexpected payload";
        break;
      }

      const fetchedAt = new Date().toISOString();
      for (const pmid of batch) {
        const entry = resultMap[pmid];
        if (entry && typeof entry === "object") {
          const meta = extractNcbiStudyMeta(
            entry as Record<string, unknown>,
            fetchedAt,
          );
          if (meta) {
            found.set(pmid, meta);
          }
        }
      }
    } catch (error) {
      ncbiTransportFailure =
        error instanceof Error ? error.message : String(error);
      break;
    }
  }

  if (!ncbiTransportFailure) {
    return { found, requestsMade };
  }

  // Fallback to Europe PMC official PubMed mirror for any PMIDs not fetched via NCBI.
  const remaining = pmids.filter((pmid) => !found.has(pmid));
  const epmcBatches = chunkArray(remaining, EUROPE_PMC_BATCH_SIZE);

  for (let i = 0; i < epmcBatches.length; i += 1) {
    const batch = epmcBatches[i]!;
    if (i > 0) {
      await sleepImpl(CROSSREF_MIN_INTERVAL_MS);
    }
    requestsMade += 1;

    const query = `(${batch.map((id) => `EXT_ID:${id}`).join(" OR ")}) AND SRC:MED`;
    const url = `${EUROPE_PMC_SEARCH_BASE}?query=${encodeURIComponent(query)}&format=json&resultType=lite&pageSize=${Math.max(batch.length, 25)}`;

    try {
      const response = await fetchWithTimeout(
        fetchImpl,
        url,
        {
          headers: {
            "User-Agent": POLITE_USER_AGENT,
            Accept: "application/json",
          },
        },
        timeoutMs,
      );

      if (!response.ok) {
        return {
          found,
          transportError: `${ncbiTransportFailure}; Europe PMC fallback returned HTTP ${response.status}`,
          requestsMade,
        };
      }

      const payload = (await response.json()) as {
        resultList?: { result?: Array<Record<string, unknown>> };
      };
      const results = payload.resultList?.result ?? [];
      const fetchedAt = new Date().toISOString();
      for (const item of results) {
        const pmid = typeof item.pmid === "string" ? item.pmid.trim() : "";
        if (!pmid) continue;
        const meta = extractEuropePmcStudyMeta(item, fetchedAt);
        if (meta) {
          found.set(pmid, meta);
        }
      }
    } catch (error) {
      return {
        found,
        transportError: `${ncbiTransportFailure}; Europe PMC fallback failed: ${error instanceof Error ? error.message : String(error)}`,
        requestsMade,
      };
    }
  }

  return {
    found,
    usedFallback: true,
    transportError: ncbiTransportFailure,
    requestsMade,
  };
}

interface DoiFetchOutcome {
  meta: RemoteStudyMeta | null;
  error?: string;
}

async function fetchDoiMetadata(
  doi: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<DoiFetchOutcome> {
  const url = `${CROSSREF_WORKS_BASE}/${encodeDoiPath(doi)}`;
  try {
    const response = await fetchWithTimeout(
      fetchImpl,
      url,
      {
        headers: {
          "User-Agent": POLITE_USER_AGENT,
          Accept: "application/json",
        },
      },
      timeoutMs,
    );

    if (response.status === 404) {
      return { meta: null, error: "DOI not found in Crossref (HTTP 404)" };
    }
    if (!response.ok) {
      return { meta: null, error: `Crossref returned HTTP ${response.status}` };
    }

    const payload = (await response.json()) as {
      message?: Record<string, unknown>;
    };
    const meta = extractCrossrefStudyMeta(payload.message);
    if (!meta) {
      return {
        meta: null,
        error: "Crossref response missing title or publication year",
      };
    }
    return { meta };
  } catch (error) {
    return {
      meta: null,
      error: `Crossref lookup failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

interface UrlFetchOutcome {
  meta: CachedUrlMeta | null;
  error?: string;
}

async function fetchRegulatoryUrl(
  url: string,
  previousHash: string | null,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<UrlFetchOutcome> {
  try {
    const response = await fetchWithTimeout(
      fetchImpl,
      url,
      {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": POLITE_USER_AGENT,
          Accept: "text/html,application/xhtml+xml,application/pdf,*/*;q=0.8",
        },
      },
      timeoutMs,
    );

    if (response.status !== 200) {
      return {
        meta: null,
        error: `Expected HTTP 200 after redirects, got HTTP ${response.status}`,
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    let snapshotHash: string;
    if (
      contentType.toLowerCase().includes("pdf") ||
      contentType.toLowerCase().includes("octet-stream")
    ) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      snapshotHash = computeSnapshotHash(bytes);
    } else {
      const rawText = await response.text();
      const readable = extractReadableText(rawText, contentType);
      snapshotHash = computeSnapshotHash(readable);
    }

    return {
      meta: {
        status: response.status,
        finalUrl: response.url || url,
        snapshotHash,
        previousHash:
          previousHash && previousHash !== snapshotHash
            ? previousHash
            : previousHash,
        fetchedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      meta: null,
      error: `Request failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

interface RegulatoryUrlRef {
  file: string;
  field: string;
  url: string;
}

function collectRegulatoryUrlRefs(
  dataset: SeedDataset,
  seedDir: string,
): RegulatoryUrlRef[] {
  const refs: RegulatoryUrlRef[] = [];

  for (const record of dataset.regulatory) {
    const file = toPosixRelative(record.filePath, seedDir);
    refs.push({ file, field: "sourceUrl", url: record.data.sourceUrl });

    record.data.changeLog.forEach((entry, idx) => {
      refs.push({
        file,
        field: `changeLog[${idx}].sourceUrl`,
        url: entry.sourceUrl,
      });
    });

    record.data.countryNotes.forEach((note, idx) => {
      if (note.sourceUrl) {
        refs.push({
          file,
          field: `countryNotes[${idx}].sourceUrl`,
          url: note.sourceUrl,
        });
      }
    });
  }

  for (const record of dataset.peptides) {
    const file = toPosixRelative(record.filePath, seedDir);
    record.data.labelDoses.forEach((dose, idx) => {
      if (dose.sourceUrl) {
        refs.push({
          file,
          field: `labelDoses[${idx}].sourceUrl`,
          url: dose.sourceUrl,
        });
      }
    });
  }

  return refs;
}

function compareStudyWithMeta(
  file: string,
  idLabel: string,
  storedTitle: string,
  storedYear: number,
  remote: RemoteStudyMeta,
  threshold: number,
): CitationIssue[] {
  const issues: CitationIssue[] = [];
  const titleResult = titlesMatch(storedTitle, remote.title, threshold);
  if (!titleResult.ok) {
    issues.push({
      file,
      id: idLabel,
      problem: `Title mismatch (${(titleResult.similarity * 100).toFixed(1)}% < ${(threshold * 100).toFixed(0)}%); remote: "${remote.title}"`,
    });
  }

  if (!yearsMatch(storedYear, remote)) {
    issues.push({
      file,
      id: idLabel,
      problem: `Year mismatch: stored ${storedYear}, remote ${remote.year}`,
    });
  }

  return issues;
}

/**
 * Verifies every study (PMID via NCBI E-utilities / Europe PMC fallback, DOI via Crossref),
 * every regulatory source URL (HTTP 200 + text snapshot hash), peptide studyDoseRanges links,
 * and bidirectional in-text Markdown citation markers (`[^pmid-...]`).
 */
export async function verifyCitations(
  options: VerifyCitationsOptions = {},
): Promise<VerifyCitationsResult> {
  const seedDir = options.seedDir ?? path.join(process.cwd(), "content-seed");
  const cachePath =
    options.cachePath ?? path.join(process.cwd(), ".cache", "citations.json");
  const refresh = options.refresh ?? false;
  const threshold = options.titleSimilarityThreshold ?? TITLE_SIMILARITY_THRESHOLD;
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  const dataset = loadAndValidateSeedDirectory(seedDir);
  const cache = loadCitationCache(cachePath);

  const issues: CitationIssue[] = [];
  const changedUrls: VerifyCitationsResult["changedUrls"] = [];
  const notes: string[] = [];

  let cacheHits = 0;
  let networkRequests = 0;
  let pmidsVerified = 0;
  let doisVerified = 0;
  let regulatoryUrlsVerified = 0;

  // 1. Collect unique PMIDs and DOIs from studies.
  const pmidsToFetch: string[] = [];
  const seenPmidsToFetch = new Set<string>();
  const doisToFetch: string[] = [];
  const seenDoisToFetch = new Set<string>();

  for (const study of dataset.studies) {
    const file = toPosixRelative(study.filePath, seedDir);
    if (!study.data.pmid && !study.data.doi) {
      issues.push({
        file,
        id: study.data.slug,
        problem: "Study entry has neither pmid nor doi",
      });
      continue;
    }

    if (study.data.pmid) {
      const cached = !refresh ? cache.pmids[study.data.pmid] : undefined;
      if (cached) {
        cacheHits += 1;
      } else if (!seenPmidsToFetch.has(study.data.pmid)) {
        seenPmidsToFetch.add(study.data.pmid);
        pmidsToFetch.push(study.data.pmid);
      }
    }

    if (study.data.doi) {
      const doiKey = normalizeDoiKey(study.data.doi);
      const cached = !refresh ? cache.dois[doiKey] : undefined;
      if (cached) {
        cacheHits += 1;
      } else if (!seenDoisToFetch.has(doiKey)) {
        seenDoisToFetch.add(doiKey);
        doisToFetch.push(study.data.doi);
      }
    }
  }

  // 2. Fetch uncached PMIDs in batches of up to 200 (<= 3 req/s).
  let pmidFetchError: string | null = null;
  if (pmidsToFetch.length > 0) {
    const outcome = await fetchPmidsMetadata(
      pmidsToFetch,
      fetchImpl,
      sleepImpl,
      timeoutMs,
    );
    networkRequests += outcome.requestsMade;
    for (const [pmid, meta] of outcome.found.entries()) {
      cache.pmids[pmid] = meta;
    }
    if (outcome.usedFallback) {
      notes.push(
        `NCBI E-utilities unreachable (${outcome.transportError}); verified PMIDs via Europe PMC PubMed mirror.`,
      );
    } else if (outcome.transportError) {
      pmidFetchError = outcome.transportError;
    }
  }

  // 3. Fetch uncached DOIs from Crossref with polite User-Agent.
  const doiErrors = new Map<string, string>();
  for (let i = 0; i < doisToFetch.length; i += 1) {
    const doi = doisToFetch[i]!;
    if (i > 0) {
      await sleepImpl(CROSSREF_MIN_INTERVAL_MS);
    }
    networkRequests += 1;
    const outcome = await fetchDoiMetadata(doi, fetchImpl, timeoutMs);
    const key = normalizeDoiKey(doi);
    if (outcome.meta) {
      cache.dois[key] = outcome.meta;
    } else if (outcome.error) {
      doiErrors.set(key, outcome.error);
    }
  }

  // 4. Compare every study's title and year against fetched/cached metadata.
  for (const study of dataset.studies) {
    const file = toPosixRelative(study.filePath, seedDir);

    if (study.data.pmid) {
      const meta = cache.pmids[study.data.pmid];
      if (!meta) {
        issues.push({
          file,
          id: `pmid:${study.data.pmid}`,
          problem:
            pmidFetchError ??
            "PMID not found in PubMed (missing from esummary response)",
        });
      } else {
        pmidsVerified += 1;
        issues.push(
          ...compareStudyWithMeta(
            file,
            `pmid:${study.data.pmid}`,
            study.data.title,
            study.data.year,
            meta,
            threshold,
          ),
        );
      }
    }

    if (study.data.doi) {
      const doiKey = normalizeDoiKey(study.data.doi);
      const meta = cache.dois[doiKey];
      if (!meta) {
        issues.push({
          file,
          id: `doi:${study.data.doi}`,
          problem: doiErrors.get(doiKey) ?? "DOI not found in Crossref",
        });
      } else {
        doisVerified += 1;
        issues.push(
          ...compareStudyWithMeta(
            file,
            `doi:${study.data.doi}`,
            study.data.title,
            study.data.year,
            meta,
            threshold,
          ),
        );
      }
    }
  }

  // 5. Verify peptide front-matter studyDoseRanges PMIDs/DOIs resolve to study entries.
  const studyPmidSet = new Set(
    dataset.studies
      .map((s) => s.data.pmid)
      .filter((p): p is string => Boolean(p)),
  );
  const studyDoiSet = new Set(
    dataset.studies
      .map((s) => (s.data.doi ? normalizeDoiKey(s.data.doi) : null))
      .filter((d): d is string => Boolean(d)),
  );

  for (const peptide of dataset.peptides) {
    const file = toPosixRelative(peptide.filePath, seedDir);
    peptide.data.studyDoseRanges.forEach((dose, idx) => {
      if (dose.pmid && !studyPmidSet.has(dose.pmid)) {
        issues.push({
          file,
          id: `studyDoseRanges[${idx}].pmid:${dose.pmid}`,
          problem: "PMID in studyDoseRanges does not match any study entry",
        });
      }
      if (dose.doi && !studyDoiSet.has(normalizeDoiKey(dose.doi))) {
        issues.push({
          file,
          id: `studyDoseRanges[${idx}].doi:${dose.doi}`,
          problem: "DOI in studyDoseRanges does not match any study entry",
        });
      }
    });
  }

  // 6. Verify regulatory source URLs (HTTP 200 after redirects + text snapshot hash).
  const regulatoryRefs = collectRegulatoryUrlRefs(dataset, seedDir);
  const uniqueUrls = Array.from(new Set(regulatoryRefs.map((r) => r.url)));
  const urlErrors = new Map<string, string>();

  for (const url of uniqueUrls) {
    const existing = cache.urls[url];
    if (existing && existing.status === 200 && !refresh) {
      cacheHits += 1;
      regulatoryUrlsVerified += 1;
      continue;
    }

    networkRequests += 1;
    const outcome = await fetchRegulatoryUrl(
      url,
      existing?.snapshotHash ?? null,
      fetchImpl,
      timeoutMs,
    );

    if (outcome.meta) {
      if (existing && existing.snapshotHash !== outcome.meta.snapshotHash) {
        changedUrls.push({
          url,
          previousHash: existing.snapshotHash,
          newHash: outcome.meta.snapshotHash,
        });
      }
      cache.urls[url] = outcome.meta;
      regulatoryUrlsVerified += 1;
    } else {
      urlErrors.set(url, outcome.error ?? "Regulatory URL check failed");
    }
  }

  for (const ref of regulatoryRefs) {
    const err = urlErrors.get(ref.url);
    if (err) {
      issues.push({
        file: ref.file,
        id: `${ref.field} (${ref.url})`,
        problem: err,
      });
    }
  }

  // 7. Verify bidirectional in-text Markdown citation markers (`[^pmid-...]`).
  const mdEntries = listSeedMarkdownFiles(seedDir);
  const markdownFiles: MarkdownCitationFile[] = mdEntries.map((entry) => {
    const split = splitMarkdownFrontMatter(readSeedText(entry.filePath));
    return {
      filePath: entry.relativePath,
      body: split.body,
      bodyStartLine: split.bodyStartLine,
    };
  });

  const studyRefs: StudyRefRecord[] = dataset.studies.map((study) => ({
    filePath: toPosixRelative(study.filePath, seedDir),
    slug: study.data.slug,
    pmid: study.data.pmid ?? null,
    doi: study.data.doi ?? null,
  }));

  issues.push(...findCitationOrphans(markdownFiles, studyRefs));

  // Persist cache with all successful fetches.
  saveCitationCache(cachePath, cache);

  return {
    issues,
    changedUrls,
    notes,
    stats: {
      studiesChecked: dataset.studies.length,
      pmidsVerified,
      doisVerified,
      regulatoryUrlsVerified,
      markdownFilesScanned: markdownFiles.length,
      cacheHits,
      networkRequests,
    },
  };
}

async function runCli(): Promise<void> {
  const refresh =
    process.argv.includes("--refresh") || process.argv.includes("--no-cache");

  const result = await verifyCitations({ refresh });

  for (const note of result.notes) {
    console.log(`[note] ${note}`);
  }

  for (const changed of result.changedUrls) {
    console.log(
      `[changed] ${changed.url} snapshot hash changed (${changed.previousHash} -> ${changed.newHash})`,
    );
  }

  if (result.issues.length > 0) {
    console.error("\nCitation verification failed:\n");
    console.error(formatCitationIssuesTable(result.issues));
    console.error(
      `\n${result.issues.length} issue(s) found across ${result.stats.studiesChecked} studies, ${result.stats.regulatoryUrlsVerified} regulatory URL(s), and ${result.stats.markdownFilesScanned} Markdown file(s).`,
    );
    process.exit(1);
  }

  console.log(
    `Citation verification passed: ${result.stats.studiesChecked} studies (${result.stats.pmidsVerified} PMIDs, ${result.stats.doisVerified} DOIs), ${result.stats.regulatoryUrlsVerified} regulatory URLs, ${result.stats.markdownFilesScanned} Markdown files (${result.stats.cacheHits} cache hits, ${result.stats.networkRequests} network calls).`,
  );
}

const isMain = process.argv[1]
  ? path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url))
  : false;

if (isMain) {
  runCli().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
