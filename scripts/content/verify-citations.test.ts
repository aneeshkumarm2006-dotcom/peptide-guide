import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  computeSnapshotHash,
  computeTitleSimilarity,
  extractCrossrefStudyMeta,
  extractEuropePmcStudyMeta,
  extractMarkdownCitationMarkers,
  extractNcbiStudyMeta,
  extractReadableText,
  findCitationOrphans,
  formatCitationIssuesTable,
  normalizeTitle,
  titlesMatch,
  yearsMatch,
} from "@/scripts/content/citation-utils";
import {
  POLITE_USER_AGENT,
  verifyCitations,
  type CitationCache,
} from "@/scripts/content/verify-citations";

describe("citation-utils pure functions", () => {
  it("normalizes titles and computes case/punctuation-insensitive similarity around 90%", () => {
    expect(
      normalizeTitle(
        "Once-Weekly <i>Semaglutide</i> in Adults with Overweight or Obesity.",
      ),
    ).toBe("once weekly semaglutide in adults with overweight or obesity");

    expect(
      computeTitleSimilarity(
        "Once-Weekly Semaglutide in Adults with Overweight or Obesity",
        "Once weekly semaglutide in adults with overweight or obesity.",
      ),
    ).toBe(1);

    // Minor UK/US spelling difference stays well above 90%
    const minorVariant = titlesMatch(
      "Randomised Trial of Semaglutide in Adults with Overweight or Obesity",
      "Randomized Trial of Semaglutide in Adults with Overweight or Obesity.",
    );
    expect(minorVariant.ok).toBe(true);
    expect(minorVariant.similarity).toBeGreaterThan(0.95);

    // Unrelated title fails clearly below 90%
    const wrongTitle = titlesMatch(
      "Once-Weekly Semaglutide in Adults with Overweight or Obesity",
      "Semaglutide and Cardiovascular Outcomes in Obesity without Diabetes",
    );
    expect(wrongTitle.ok).toBe(false);
    expect(wrongTitle.similarity).toBeLessThan(0.9);
  });

  it("extracts study metadata and matches publication years across NCBI, Europe PMC, and Crossref", () => {
    const ncbi = extractNcbiStudyMeta({
      title: "Once-Weekly Semaglutide in Adults with Overweight or Obesity.",
      pubdate: "2021 Mar 18",
      epubdate: "2021 Feb 10",
    });
    expect(ncbi).not.toBeNull();
    expect(ncbi?.year).toBe(2021);
    expect(yearsMatch(2021, ncbi!)).toBe(true);
    expect(yearsMatch(2020, ncbi!)).toBe(false);

    // Handles epub-ahead-of-print spanning year boundary cleanly
    const crossYear = extractNcbiStudyMeta({
      title: "Example Study",
      pubdate: "2024 Jan 4",
      epubdate: "2023 Dec 28",
    });
    expect(yearsMatch(2024, crossYear!)).toBe(true);
    expect(yearsMatch(2023, crossYear!)).toBe(true);
    expect(yearsMatch(2022, crossYear!)).toBe(false);

    const epmc = extractEuropePmcStudyMeta({
      title: "Semaglutide and Cardiovascular Outcomes in Obesity without Diabetes.",
      pubYear: "2023",
    });
    expect(epmc?.year).toBe(2023);
    expect(epmc?.source).toBe("europepmc");

    const crossref = extractCrossrefStudyMeta({
      title: ["Once-Weekly Semaglutide in Adults with Overweight or Obesity"],
      "published-print": { "date-parts": [[2021, 3, 18]] },
      issued: { "date-parts": [[2021, 3, 18]] },
    });
    expect(crossref?.year).toBe(2021);
    expect(crossref?.source).toBe("crossref");

    const crossrefWithSubtitle = extractCrossrefStudyMeta({
      title: [
        "Effects of an Oral Ghrelin Mimetic on Body Composition and Clinical Outcomes in Healthy Older Adults",
      ],
      subtitle: ["A Randomized Trial"],
      "published-print": { "date-parts": [[2008, 11, 4]] },
    });
    expect(crossrefWithSubtitle?.title).toBe(
      "Effects of an Oral Ghrelin Mimetic on Body Composition and Clinical Outcomes in Healthy Older Adults: A Randomized Trial",
    );
    expect(crossrefWithSubtitle?.year).toBe(2008);
  });

  it("produces stable short snapshot hashes ignoring script changes and reacting to text changes", () => {
    const htmlA =
      "<html><head><script>window.__nonce='abc123'</script></head><body><h1>Drugs@FDA</h1><p>Approved NDA 209637.</p></body></html>";
    const htmlB =
      "<html><head><script>window.__nonce='xyz999'</script></head><body><h1>Drugs@FDA</h1><p>Approved NDA 209637.</p></body></html>";
    const htmlChanged =
      "<html><body><h1>Drugs@FDA</h1><p>Withdrawn NDA 209637.</p></body></html>";

    const hashA = computeSnapshotHash(extractReadableText(htmlA, "text/html"));
    const hashB = computeSnapshotHash(extractReadableText(htmlB, "text/html"));
    const hashChanged = computeSnapshotHash(
      extractReadableText(htmlChanged, "text/html"),
    );

    expect(hashA).toHaveLength(16);
    expect(hashA).toBe(hashB);
    expect(hashA).not.toBe(hashChanged);
  });

  it("extracts Markdown citation markers ignoring code blocks, inline code, and footnote definitions", () => {
    const md = [
      "STEP 1 reported 14.9% weight reduction[^pmid-33567185].",
      "Inline code `[^pmid-99999999]` is ignored.",
      "```markdown",
      "Fenced code [^pmid-88888888] is ignored.",
      "```",
      "SELECT tracked cardiovascular events[^doi-10.1056/NEJMoa2307563].",
      "",
      "[^pmid-33567185]: Footnote definition line is ignored.",
    ].join("\n");

    const markers = extractMarkdownCitationMarkers(md, 10);
    expect(markers).toEqual([
      { id: "pmid-33567185", raw: "[^pmid-33567185]", line: 10 },
      {
        id: "doi-10.1056/NEJMoa2307563",
        raw: "[^doi-10.1056/NEJMoa2307563]",
        line: 15,
      },
    ]);
  });

  it("flags orphan citations in both directions (unresolved marker and uncited study)", () => {
    const studies = [
      {
        filePath: "studies/step-1.json",
        slug: "step-1",
        pmid: "33567185",
        doi: "10.1056/NEJMoa2032183",
      },
      {
        filePath: "studies/uncited-trial.json",
        slug: "uncited-trial",
        pmid: "11111111",
        doi: null,
      },
    ];

    const issues = findCitationOrphans(
      [
        {
          filePath: "peptides/semaglutide.md",
          body: "Valid cite[^pmid-33567185] and missing cite[^pmid-99999999].",
          bodyStartLine: 20,
        },
      ],
      studies,
    );

    expect(issues).toHaveLength(2);
    expect(issues[0]?.file).toBe("peptides/semaglutide.md");
    expect(issues[0]?.id).toContain("[^pmid-99999999]");
    expect(issues[1]?.file).toBe("studies/uncited-trial.json");
    expect(issues[1]?.problem).toContain("Orphan study");

    const table = formatCitationIssuesTable(issues);
    expect(table).toContain("file");
    expect(table).toContain("id");
    expect(table).toContain("problem");
  });
});

function writeFixtureSeed(root: string, opts?: { mismatchTitle?: boolean; badUrl?: boolean; omitMarker?: boolean }) {
  mkdirSync(path.join(root, "studies"), { recursive: true });
  mkdirSync(path.join(root, "peptides"), { recursive: true });
  mkdirSync(path.join(root, "regulatory"), { recursive: true });

  writeFileSync(
    path.join(root, "studies", "step-1.json"),
    JSON.stringify(
      {
        title: opts?.mismatchTitle
          ? "Completely Different Unrelated Title About Something Else"
          : "Once-Weekly Semaglutide in Adults with Overweight or Obesity",
        slug: "step-1",
        year: 2021,
        type: "RCT",
        sampleSize: "1,961",
        finding: "Mean weight change was -14.9% at 68 weeks.",
        pmid: "33567185",
        doi: "10.1056/NEJMoa2032183",
        peptides: ["semaglutide"],
        sample: true,
      },
      null,
      2,
    ),
  );

  writeFileSync(
    path.join(root, "regulatory", "semaglutide.json"),
    JSON.stringify(
      {
        peptide: "semaglutide",
        slug: "semaglutide",
        legalStatus: "approved",
        fdaStatus: "Approved prescription medicine.",
        approvedBrands: ["Wegovy"],
        compounding503A: "Limited to statutory exceptions.",
        compounding503B: "Not permitted outside shortages.",
        compoundingSummary: "Limited to statutory exceptions",
        rxRequired: true,
        wadaStatus: "Not prohibited",
        countryNotes: [],
        sourceUrl: opts?.badUrl
          ? "https://www.fda.gov/missing-page"
          : "https://www.fda.gov/semaglutide-record",
        checkedDate: "2026-12-01",
        changeLog: [],
        status: "published",
        sample: true,
      },
      null,
      2,
    ),
  );

  writeFileSync(
    path.join(root, "peptides", "semaglutide.md"),
    [
      "---",
      "name: Semaglutide",
      "slug: semaglutide",
      "category: GLP-1 & metabolic",
      "summary: Prescription GLP-1 receptor agonist.",
      "mechanism: Activates GLP-1 receptors.",
      "evidenceGrade: A",
      'routes: ["Subcutaneous injection"]',
      'halfLife: "~7 days"',
      "storageDry: Refrigerate unopened pens.",
      "storageMixed: Follow prescribing leaflet.",
      "wadaStatus: Not prohibited",
      "rxRequired: true",
      "legalStatus: approved",
      "regulatoryEntry: semaglutide",
      'studies: ["step-1"]',
      "status: published",
      "sample: true",
      "---",
      "",
      opts?.omitMarker
        ? "STEP 1 found 14.9% mean weight loss without an in-text marker."
        : "STEP 1 found 14.9% mean weight loss[^pmid-33567185].",
    ].join("\n"),
  );
}

describe("verifyCitations end-to-end with mocked network and cache", () => {
  it("verifies PMID via NCBI, DOI via Crossref with polite UA, regulatory URL HTTP 200, caches results, and detects changes on refresh", async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-cite-test-"));
    try {
      const seedDir = path.join(tmpDir, "content-seed");
      const cachePath = path.join(tmpDir, ".cache", "citations.json");
      writeFixtureSeed(seedDir);

      let fdaPageBody = "<html><body><h1>Drugs@FDA</h1><p>Version 1</p></body></html>";
      const seenHeaders: Array<{ url: string; ua: string | null }> = [];

      const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const headers = new Headers(init?.headers);
        seenHeaders.push({ url, ua: headers.get("user-agent") });

        if (url.startsWith("https://eutils.ncbi.nlm.nih.gov/")) {
          return new Response(
            JSON.stringify({
              result: {
                uids: ["33567185"],
                "33567185": {
                  uid: "33567185",
                  title: "Once-Weekly Semaglutide in Adults with Overweight or Obesity.",
                  pubdate: "2021 Mar 18",
                },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }

        if (url.startsWith("https://api.crossref.org/works/")) {
          return new Response(
            JSON.stringify({
              message: {
                title: ["Once-Weekly Semaglutide in Adults with Overweight or Obesity"],
                issued: { "date-parts": [[2021, 3, 18]] },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }

        if (url === "https://www.fda.gov/semaglutide-record") {
          return new Response(fdaPageBody, {
            status: 200,
            headers: { "content-type": "text/html" },
          });
        }

        return new Response("Not Found", { status: 404 });
      }) as unknown as typeof fetch;

      // Run 1: populates cache
      const firstRun = await verifyCitations({
        seedDir,
        cachePath,
        fetchImpl: mockFetch,
        sleepImpl: async () => {},
      });

      expect(firstRun.issues).toEqual([]);
      expect(firstRun.stats.pmidsVerified).toBe(1);
      expect(firstRun.stats.doisVerified).toBe(1);
      expect(firstRun.stats.regulatoryUrlsVerified).toBe(1);
      expect(firstRun.stats.networkRequests).toBe(3);

      const crossrefCall = seenHeaders.find((h) =>
        h.url.startsWith("https://api.crossref.org/works/"),
      );
      expect(crossrefCall?.ua).toBe(POLITE_USER_AGENT);

      const savedCache = JSON.parse(readFileSync(cachePath, "utf8")) as CitationCache;
      expect(savedCache.pmids["33567185"]?.year).toBe(2021);
      expect(savedCache.dois["10.1056/nejmoa2032183"]?.year).toBe(2021);
      expect(savedCache.urls["https://www.fda.gov/semaglutide-record"]?.snapshotHash).toHaveLength(16);

      // Run 2: uses cache with zero network requests
      const secondRun = await verifyCitations({
        seedDir,
        cachePath,
        fetchImpl: mockFetch,
        sleepImpl: async () => {},
      });
      expect(secondRun.issues).toEqual([]);
      expect(secondRun.stats.networkRequests).toBe(0);
      expect(secondRun.stats.cacheHits).toBe(3);

      // Run 3: refresh detects page text change via snapshot hash
      fdaPageBody = "<html><body><h1>Drugs@FDA</h1><p>Version 2 Updated</p></body></html>";
      const refreshRun = await verifyCitations({
        seedDir,
        cachePath,
        refresh: true,
        fetchImpl: mockFetch,
        sleepImpl: async () => {},
      });
      expect(refreshRun.issues).toEqual([]);
      expect(refreshRun.changedUrls).toHaveLength(1);
      expect(refreshRun.changedUrls[0]?.previousHash).not.toBe(
        refreshRun.changedUrls[0]?.newHash,
      );
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("fails on title mismatch, non-200 regulatory URL, and orphan study", async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-cite-fail-"));
    try {
      const seedDir = path.join(tmpDir, "content-seed");
      const cachePath = path.join(tmpDir, ".cache", "citations.json");
      writeFixtureSeed(seedDir, {
        mismatchTitle: true,
        badUrl: true,
        omitMarker: true,
      });

      const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith("https://eutils.ncbi.nlm.nih.gov/")) {
          return new Response(
            JSON.stringify({
              result: {
                "33567185": {
                  title: "Once-Weekly Semaglutide in Adults with Overweight or Obesity.",
                  pubdate: "2021 Mar 18",
                },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.startsWith("https://api.crossref.org/works/")) {
          return new Response(
            JSON.stringify({
              message: {
                title: ["Once-Weekly Semaglutide in Adults with Overweight or Obesity"],
                issued: { "date-parts": [[2021]] },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("Not Found", { status: 404 });
      }) as unknown as typeof fetch;

      const result = await verifyCitations({
        seedDir,
        cachePath,
        fetchImpl: mockFetch,
        sleepImpl: async () => {},
      });

      expect(result.issues.some((i) => i.problem.includes("Title mismatch"))).toBe(true);
      expect(result.issues.some((i) => i.problem.includes("HTTP 404"))).toBe(true);
      expect(result.issues.some((i) => i.problem.includes("Orphan study"))).toBe(true);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("falls back to Europe PMC cleanly when NCBI E-utilities fails at the network layer", async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-cite-epmc-"));
    try {
      const seedDir = path.join(tmpDir, "content-seed");
      const cachePath = path.join(tmpDir, ".cache", "citations.json");
      writeFixtureSeed(seedDir);

      const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith("https://eutils.ncbi.nlm.nih.gov/")) {
          throw new Error("ENOTFOUND eutils.ncbi.nlm.nih.gov");
        }
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) {
          return new Response(
            JSON.stringify({
              resultList: {
                result: [
                  {
                    pmid: "33567185",
                    title: "Once-Weekly Semaglutide in Adults with Overweight or Obesity.",
                    pubYear: "2021",
                  },
                ],
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.startsWith("https://api.crossref.org/works/")) {
          return new Response(
            JSON.stringify({
              message: {
                title: ["Once-Weekly Semaglutide in Adults with Overweight or Obesity"],
                issued: { "date-parts": [[2021]] },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("<html><body>OK</body></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      }) as unknown as typeof fetch;

      const result = await verifyCitations({
        seedDir,
        cachePath,
        fetchImpl: mockFetch,
        sleepImpl: async () => {},
      });

      expect(result.issues).toEqual([]);
      expect(result.notes[0]).toContain("Europe PMC");
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("batches >200 PMIDs into NCBI esummary chunks of 200 and rate-limits between batches", async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-cite-batch-"));
    try {
      const seedDir = path.join(tmpDir, "content-seed");
      const cachePath = path.join(tmpDir, ".cache", "citations.json");
      mkdirSync(path.join(seedDir, "studies"), { recursive: true });
      mkdirSync(path.join(seedDir, "posts"), { recursive: true });

      const markers: string[] = [];
      for (let i = 1; i <= 205; i += 1) {
        const pmid = String(10000000 + i);
        markers.push(`[^pmid-${pmid}]`);
        writeFileSync(
          path.join(seedDir, "studies", `study-${i}.json`),
          JSON.stringify({
            title: `Trial number ${i} of peptide kinetics`,
            slug: `study-${i}`,
            year: 2022,
            type: "RCT",
            sampleSize: "100",
            finding: "Measured plasma half-life.",
            pmid,
            peptides: [],
            sample: true,
          }),
        );
      }

      writeFileSync(
        path.join(seedDir, "posts", "citations-index.md"),
        [
          "---",
          "title: Citation batch fixture",
          "slug: citations-index",
          "type: guide",
          "dek: Fixture exercising 205 PMIDs.",
          "---",
          "",
          `All trials cited: ${markers.join(" ")}.`,
        ].join("\n"),
      );

      const batchSizes: number[] = [];
      const sleepCalls: number[] = [];

      const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input));
        const ids = (url.searchParams.get("id") ?? "").split(",").filter(Boolean);
        batchSizes.push(ids.length);

        const resultObj: Record<string, unknown> = { uids: ids };
        for (const id of ids) {
          const idx = Number.parseInt(id, 10) - 10000000;
          resultObj[id] = {
            uid: id,
            title: `Trial number ${idx} of peptide kinetics.`,
            pubdate: "2022 May",
          };
        }

        return new Response(JSON.stringify({ result: resultObj }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }) as unknown as typeof fetch;

      const result = await verifyCitations({
        seedDir,
        cachePath,
        fetchImpl: mockFetch,
        sleepImpl: async (ms) => {
          sleepCalls.push(ms);
        },
      });

      expect(result.issues).toEqual([]);
      expect(batchSizes).toEqual([200, 5]);
      expect(sleepCalls.length).toBe(1);
      expect(sleepCalls[0]).toBeGreaterThan(0);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
