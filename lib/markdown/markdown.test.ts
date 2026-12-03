import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AutoLinkEntry } from "@/lib/data/types";
import { extractMarkdownToc, renderMarkdownToReact } from "@/lib/markdown/index";

const SAMPLE_AUTOLINKS: AutoLinkEntry[] = [
  {
    type: "peptide",
    slug: "semaglutide",
    label: "Semaglutide",
    phrases: ["Semaglutide", "Wegovy"],
    href: "/peptides/semaglutide",
  },
  {
    type: "peptide",
    slug: "bpc-157",
    label: "BPC-157",
    phrases: ["BPC-157"],
    href: "/peptides/bpc-157",
  },
  {
    type: "peptide",
    slug: "nad-plus",
    label: "NAD+",
    phrases: ["NAD+"],
    href: "/peptides/nad-plus",
  },
  {
    type: "glossary",
    slug: "reconstitution",
    label: "Reconstitution",
    phrases: ["reconstitution", "reconstituting"],
    href: "/glossary/reconstitution",
  },
  {
    type: "glossary",
    slug: "bacteriostatic-water",
    label: "Bacteriostatic water",
    phrases: ["bacteriostatic water"],
    href: "/glossary/bacteriostatic-water",
  },
];

describe("Markdown renderer and custom blocks", () => {
  it("renders :::takeaways, :::callout (note and caution), and {{calculator}} blocks", () => {
    const md = [
      ":::takeaways[Key points]",
      "- First point about maths",
      "- Second point about storage",
      ":::",
      "",
      ':::callout{type="note" eyebrow="Maths, not prescriptions"}',
      "Calculators perform arithmetic only.",
      ":::",
      "",
      ':::callout{type="caution" title="Spotting unsafe products"}',
      "Unregulated vials lack batch sterility testing.",
      ":::",
      "",
      '{{calculator peptide="semaglutide" vial="5" water="2" dose="250mcg"}}',
      "",
      'Inline code `{{calculator peptide="ignored"}}` stays literal.',
    ].join("\n");

    const html = renderToStaticMarkup(renderMarkdownToReact(md));

    expect(html).toContain('data-md-block="takeaways"');
    expect(html).toContain("Key points");
    expect(html).toContain("First point about maths");

    expect(html).toContain('data-md-block="callout"');
    expect(html).toContain('data-variant="note"');
    expect(html).toContain("Maths, not prescriptions");

    expect(html).toContain('data-variant="caution"');
    expect(html).toContain("Spotting unsafe products");

    expect(html).toContain('data-calculator-embed="true"');
    expect(html).toContain('data-peptide="semaglutide"');
    expect(html).toContain("/tools/reconstitution-calculator?peptide=semaglutide");
    // Live lib/calc output rendered for 5 mg + 2 mL + 250 mcg => 10 units & 20 whole doses
    expect(html).toContain(">10</output>");
    expect(html).toContain("20 whole doses");
    expect(html).toContain('data-syringe-visual="true"');

    // Inline code shortcode is NOT converted into a second calculator embed
    expect(html).toContain("{{calculator peptide=&quot;ignored&quot;}}");
    expect(html.match(/data-calculator-embed="true"/g)).toHaveLength(1);
  });

  it("auto-links only the first mention of each peptide and glossary term, including hyphen/plus names, and skips headings, code, and self-links", () => {
    const md = [
      "## Semaglutide and reconstitution overview",
      "",
      "Comparing BPC-157, NAD+, and Wegovy alongside bacteriostatic water during reconstitution.",
      "",
      "Second mentions of semaglutide, BPC-157, NAD+, and reconstituting must stay plain text.",
      "",
      "Code mentions like `BPC-157` or [manual links](/custom) stay untouched.",
    ].join("\n");

    const html = renderToStaticMarkup(
      renderMarkdownToReact(md, { autoLinks: SAMPLE_AUTOLINKS }),
    );

    // Heading itself must NOT contain an auto-link
    expect(html).toMatch(
      /<h2[^>]*id="semaglutide-and-reconstitution-overview"[^>]*>Semaglutide and reconstitution overview/,
    );

    // Each entity is auto-linked exactly once (even when an alias like Wegovy appeared first, semaglutide second)
    expect(html.match(/data-autolink-slug="semaglutide"/g)).toHaveLength(1);
    expect(html.match(/data-autolink-slug="bpc-157"/g)).toHaveLength(1);
    expect(html.match(/data-autolink-slug="nad-plus"/g)).toHaveLength(1);
    expect(html.match(/data-autolink-slug="reconstitution"/g)).toHaveLength(1);
    expect(
      html.match(/data-autolink-slug="bacteriostatic-water"/g),
    ).toHaveLength(1);

    // Self-entity suppression: on the semaglutide page, Semaglutide/Wegovy is never auto-linked
    const selfHtml = renderToStaticMarkup(
      renderMarkdownToReact(md, {
        autoLinks: SAMPLE_AUTOLINKS,
        currentEntity: { type: "peptide", slug: "semaglutide" },
      }),
    );
    expect(selfHtml).not.toContain('data-autolink-slug="semaglutide"');
    expect(selfHtml).toContain('data-autolink-slug="reconstitution"');
  });

  it("renders GFM tables, downgrades body H1 to H2, and matches TOC slugs to rehype-slug", () => {
    const md = [
      "# Body Heading One",
      "",
      "## Mechanism & Kinetics",
      "",
      "| Check | Value |",
      "| --- | --- |",
      "| Half-life | 7 days |",
    ].join("\n");

    const html = renderToStaticMarkup(renderMarkdownToReact(md));
    const toc = extractMarkdownToc(md);

    expect(html).not.toContain("<h1");
    expect(html).toContain("<table");
    expect(html).toContain('id="mechanism--kinetics"');
    expect(toc).toEqual([
      { id: "mechanism--kinetics", label: "Mechanism & Kinetics" },
    ]);
  });

  it("renders inline citation markers as numbered links and supports suppressing duplicate calculator embeds", () => {
    const md = [
      "STEP 1 reported 14.9% mean weight loss[^pmid-33567185].",
      "",
      '{{calculator peptide="semaglutide" vial="5" water="2" dose="250mcg"}}',
    ].join("\n");

    const html = renderToStaticMarkup(
      renderMarkdownToReact(md, {
        suppressCalculatorEmbed: true,
        citations: [
          {
            id: "step-1-wilding-2021",
            index: 1,
            slug: "step-1-wilding-2021",
            pmid: "33567185",
            label: "STEP 1 (2021)",
          },
        ],
      }),
    );

    expect(html).toContain('href="#ref-step-1-wilding-2021"');
    expect(html).toContain(">[1]</a>");
    expect(html).not.toContain("[^pmid-33567185]");
    expect(html).not.toContain('data-calculator-embed="true"');

    const demoted = renderToStaticMarkup(
      renderMarkdownToReact("## Subheading\n\n### Deeper", {
        demoteHeadings: true,
      }),
    );
    expect(demoted).toContain("<h3");
    expect(demoted).toContain("<h4");
    expect(demoted).not.toContain("<h2");
  });

  it("preserves inline ratios like 2:1 and 1:2:1 as plain text without nesting a div inside p", () => {
    const md =
      "Participants were randomised 2:1 (and 1:2:1 in dose-ranging arms) before 10:30 baseline labs.";
    const html = renderToStaticMarkup(renderMarkdownToReact(md));

    expect(html).toContain("randomised 2:1 (and 1:2:1 in dose-ranging arms) before 10:30 baseline labs.");
    expect(html).not.toContain("<div>");
  });
});
