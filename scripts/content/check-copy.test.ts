import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkCopy } from "@/scripts/content/check-copy";
import {
  extractJsonStringEntries,
  findTrackingParam,
  formatCopyIssuesTable,
  isAllowedSourceDomain,
  lintJsonFile,
  lintMarkdownFile,
  lintTextField,
} from "@/scripts/content/copy-rules";

describe("copy-rules individual lint rules", () => {
  it("flags banned AI words and phrases from GEMINI.md §8 as errors while allowing clinical 'elevated'", () => {
    const badText = [
      "Let's dive in and delve into the peptide landscape.",
      "It's important to note that this cutting-edge, robust protocol is a game-changer.",
      "Whether you're a beginner or a clinician, not only does it work but also it is crucial.",
      "In today's world, look no further for a seamless holistic journey. Furthermore, in conclusion.",
      "This may elevate your daily routine.",
    ].join("\n");

    const issues = lintTextField({ file: "fixture.md", text: badText, startLine: 1 });
    const aiIssues = issues.filter((i) => i.rule === "banned-ai-phrase");

    expect(aiIssues.every((i) => i.severity === "error")).toBe(true);
    expect(aiIssues.length).toBeGreaterThanOrEqual(14);
    expect(aiIssues.some((i) => i.line === 1 && i.message.includes("delve"))).toBe(true);
    expect(aiIssues.some((i) => i.line === 3 && i.message.toLowerCase().includes("not only"))).toBe(true);
    expect(aiIssues.some((i) => i.line === 5 && i.message.includes("elevate"))).toBe(true);

    // Clinical "elevated" must not false-positive
    const clinicalText = "Routine labs check for elevated liver enzymes or elevated blood glucose.";
    expect(
      lintTextField({ file: "clinical.md", text: clinicalText }),
    ).toEqual([]);
  });

  it("warns (does not error) on more than one em dash per paragraph, and allows one per paragraph", () => {
    const okText = [
      "Semaglutide is a GLP-1 receptor agonist — approved for diabetes and weight management.",
      "",
      "A second paragraph can also use one em dash — without triggering a warning.",
    ].join("\n");

    expect(lintTextField({ file: "ok.md", text: okText })).toEqual([]);

    const denseText = [
      "First paragraph has one em dash — fine.",
      "",
      "Second paragraph uses two — first one here — and a second right after.",
    ].join("\n");

    const issues = lintTextField({ file: "dense.md", text: denseText, startLine: 10 });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      file: "dense.md",
      line: 12,
      severity: "warning",
      rule: "em-dash-density",
    });
  });

  it("flags cure and guarantee claims as errors without false-triggering on cautious disclaimers", () => {
    const bad = "This miracle peptide cures joint pain and is proven to give guaranteed results.";
    const issues = lintTextField({ file: "claims.md", text: bad });
    const rules = issues.filter((i) => i.rule === "cure-or-guarantee");
    expect(rules).toHaveLength(4);
    expect(rules.every((i) => i.severity === "error")).toBe(true);

    const cautious = "Unregulated vials carry no guarantee of sterility and are not a cure.";
    expect(lintTextField({ file: "safe.md", text: cautious })).toEqual([]);
  });

  it("flags where-to-buy wording as errors", () => {
    const bad =
      "Use a coupon or discount code to buy and order online from a peptide vendor or supplier.";
    const issues = lintTextField({ file: "commerce.md", text: bad });
    const wtb = issues.filter((i) => i.rule === "where-to-buy");
    expect(wtb).toHaveLength(6);
    expect(wtb.every((i) => i.severity === "error")).toBe(true);
  });

  it("enforces the source domain allowlist and flags tracking parameters", () => {
    expect(isAllowedSourceDomain("pubmed.ncbi.nlm.nih.gov")).toBe(true);
    expect(isAllowedSourceDomain("www.accessdata.fda.gov")).toBe(true);
    expect(isAllowedSourceDomain("ema.europa.eu")).toBe(true);
    expect(isAllowedSourceDomain("onlinelibrary.wiley.com")).toBe(true);
    expect(isAllowedSourceDomain("www.sciencedirect.com")).toBe(true);
    expect(isAllowedSourceDomain("evil-fda.gov.scam.com")).toBe(false);
    expect(isAllowedSourceDomain("peptideshop.example")).toBe(false);

    expect(findTrackingParam("https://pubmed.ncbi.nlm.nih.gov/33567185/?utm_source=x")).toBe("utm_source");
    expect(findTrackingParam("https://doi.org/10.1056/NEJMoa2032183?ref=partner")).toBe("ref");
    expect(findTrackingParam("https://www.fda.gov/drugs?aff=123")).toBe("aff");
    expect(findTrackingParam("https://www.fda.gov/drugs?event=overview")).toBeNull();

    const text = [
      "Allowed [STEP 1](https://pubmed.ncbi.nlm.nih.gov/33567185/) and [Lancet](https://doi.org/10.1016/S0140-6736(18)31773-2) and [internal](/peptides/semaglutide).",
      "Bad domain [shop](https://peptideshop.example/bpc-157).",
      "Tracked [FDA](https://www.fda.gov/drugs?utm_medium=email) and [DOI](https://doi.org/10.1056/NEJMoa2032183?ref=blog&aff_id=9).",
    ].join("\n");

    const issues = lintTextField({ file: "links.md", text, startLine: 1 });
    expect(issues.filter((i) => i.rule === "non-source-link")).toHaveLength(1);
    expect(issues.filter((i) => i.rule === "tracking-param")).toHaveLength(2);
    // Allowed URLs (e.g. ema.europa.eu) never trigger country-or-region checks
    expect(
      lintTextField({
        file: "ema.md",
        text: "See [prescribing record](https://www.ema.europa.eu/en/medicines/human/EPAR/ozempic).",
      }),
    ).toEqual([]);
  });

  it("flags country and region names in body copy as errors, with safe case sensitivity and citation/source exceptions", () => {
    const bad = [
      "Approved in the US, USA, UK, Canada, Australia, and the EU.",
      "American and British regulators reviewed the European trial.",
      "Also sold across Germany, France, New Zealand, and by Polish pharmacies.",
    ].join("\n");

    const issues = lintTextField({ file: "geo.md", text: bad, startLine: 1 });
    const geo = issues.filter((i) => i.rule === "country-or-region");
    expect(geo.every((i) => i.severity === "error")).toBe(true);
    expect(geo.length).toBeGreaterThanOrEqual(12);

    // Lowercase "us", "polish", "USD", "plain English", and "Greek letter" must NOT trigger
    const clean =
      "Contact us for corrections in plain English. Beta is a Greek letter. List price is 900 USD; do not polish the vial.";
    expect(lintTextField({ file: "clean.md", text: clean })).toEqual([]);

    // Exempt inside citation titles and source name fields
    const exempted = lintTextField({
      file: "source.json",
      text: "European Medicines Agency Assessment Report (United States & UK Cohort)",
      isCitationOrSourceName: true,
    });
    expect(exempted).toEqual([]);
  });

  it("flags hard-coded counts like '30 peptides' or '11 goals' as errors", () => {
    const bad =
      "Browse 30 peptides, 11 goals, 15 comparisons, 15 guides, 40 terms, and 6 compounds.";
    const issues = lintTextField({ file: "counts.md", text: bad });
    const countIssues = issues.filter((i) => i.rule === "hardcoded-count");
    expect(countIssues).toHaveLength(6);
    expect(countIssues.every((i) => i.severity === "error")).toBe(true);

    // Clinical/math numbers must not trigger
    const ok = "A 31-amino-acid chain studied for 68 weeks in 1,961 adults at 2.4 mg.";
    expect(lintTextField({ file: "ok-numbers.md", text: ok })).toEqual([]);
  });
});

describe("file-level Markdown and JSON copy linting with exact line numbers", () => {
  it("reports exact line numbers across YAML front matter and Markdown body, respecting field exemptions", () => {
    const md = [
      "---", // line 1
      "name: Semaglutide", // line 2
      "summary: Approved in the US with robust results.", // line 3
      "labelDoses:", // line 4
      "  - indication: Weight management", // line 5
      "    dose: 2.4 mg", // line 6
      "    schedule: Weekly", // line 7
      "    route: Subcutaneous", // line 8
      "    citation: US FDA Prescribing Information (NDA 215256)", // line 9 (exempt from country-or-region)
      "    sourceUrl: https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?ApplNo=215256", // line 10
      "---", // line 11
      "", // line 12
      "Our index lists 30 peptides for readers in Canada.", // line 13
    ].join("\n");

    const issues = lintMarkdownFile("peptides/semaglutide.md", "peptides", md);

    expect(issues.some((i) => i.line === 3 && i.rule === "country-or-region")).toBe(true);
    expect(issues.some((i) => i.line === 3 && i.rule === "banned-ai-phrase")).toBe(true);
    // Line 9 is a citation source field, so "US" there is exempt
    expect(issues.some((i) => i.line === 9)).toBe(false);
    expect(issues.some((i) => i.line === 13 && i.rule === "hardcoded-count")).toBe(true);
    expect(issues.some((i) => i.line === 13 && i.rule === "country-or-region")).toBe(true);
  });

  it("tracks exact JSON line numbers and exempts study verbatim titles and regulatory countryNotes", () => {
    const studyJson = JSON.stringify(
      {
        title: "Robust US Multicenter Trial of Semaglutide", // line 2 (verbatim study title -> exempt)
        slug: "sample-study",
        year: 2023,
        type: "RCT",
        sampleSize: "500",
        finding: "Participants in Canada saw guaranteed weight loss.", // line 7 (prose -> flagged!)
        pmid: "33567185",
      },
      null,
      2,
    );

    const entries = extractJsonStringEntries(studyJson);
    const findingEntry = entries.find((e) => e.path.join(".") === "finding");
    expect(findingEntry?.line).toBe(7);

    const studyIssues = lintJsonFile("studies/sample.json", "studies", studyJson);
    expect(studyIssues.some((i) => i.line === 2)).toBe(false);
    expect(studyIssues.some((i) => i.line === 7 && i.rule === "country-or-region")).toBe(true);
    expect(studyIssues.some((i) => i.line === 7 && i.rule === "cure-or-guarantee")).toBe(true);

    const regJson = JSON.stringify(
      {
        peptide: "semaglutide",
        slug: "semaglutide",
        fdaStatus: "Approved prescription medicine.",
        countryNotes: [
          {
            region: "United States",
            note: "Approved in the United States under NDA 209637.",
            sourceUrl: "https://www.fda.gov/drugs?utm_source=bad",
          },
        ],
        sourceTitle: "European Medicines Agency Assessment",
        sourceUrl: "https://www.accessdata.fda.gov/scripts/cder/daf/",
      },
      null,
      2,
    );

    const regIssues = lintJsonFile("regulatory/semaglutide.json", "regulatory", regJson);
    // countryNotes and sourceTitle are exempt from country-or-region, but tracking params still fail!
    expect(regIssues).toHaveLength(1);
    expect(regIssues[0]?.rule).toBe("tracking-param");
  });

  it("runs checkCopy over a directory separating warnings from errors", () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "mpg-copy-test-"));
    try {
      mkdirSync(path.join(tmpDir, "posts"), { recursive: true });
      writeFileSync(
        path.join(tmpDir, "posts", "em-dash-only.md"),
        [
          "---",
          "title: Clean guide",
          "slug: clean-guide",
          "type: guide",
          "dek: Short standfirst.",
          "---",
          "",
          "This paragraph has two em dashes — first pause — and second pause.",
        ].join("\n"),
      );

      const res = checkCopy({ seedDir: tmpDir });
      expect(res.errors).toHaveLength(0);
      expect(res.warnings).toHaveLength(1);
      expect(res.warnings[0]?.rule).toBe("em-dash-density");

      const report = formatCopyIssuesTable(res.issues);
      expect(report).toContain("warning");
      expect(report).toContain("em-dash-density");
      expect(report).toContain("posts/em-dash-only.md");
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
