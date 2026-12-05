import { getPublishedPeptides } from "@/lib/data/index";
import { SITE_NAME, absoluteUrl } from "@/lib/site";

// llms.txt (https://llmstxt.org): a plain Markdown map of the site for AI tools.
export async function GET(): Promise<Response> {
  const peptides = await getPublishedPeptides();
  const link = (title: string, path: string, note?: string) =>
    `- [${title}](${absoluteUrl(path)})${note ? `: ${note}` : ""}`;

  const body = [
    `# ${SITE_NAME}`,
    "",
    "> Plain-language peptide reference: evidence grades, legal status, and dosing maths traced to primary sources. No sellers, no commissions.",
    "",
    "Educational content only, not medical advice. Each peptide page grades the human evidence and links its sources.",
    "",
    "## Main sections",
    "",
    link("Peptide catalog", "/peptides", "every peptide profile"),
    link("Categories", "/categories", "peptides grouped by goal"),
    link("Comparisons", "/compare", "side-by-side peptide comparisons"),
    link("Research summaries", "/research", "plain-language study summaries"),
    link("Guides", "/guides"),
    link("News", "/news"),
    link("Glossary", "/glossary"),
    link("Tools", "/tools", "reconstitution, dose, half-life and unit calculators"),
    "",
    "## Peptides",
    "",
    ...peptides.map((p) => link(p.name, `/peptides/${p.slug}`, p.summary.replace(/\s+/g, " ").trim())),
    "",
    "## About",
    "",
    link("Methodology", "/methodology", "how evidence grades are assigned"),
    link("Editorial policy", "/editorial-policy"),
    link("Medical disclaimer", "/medical-disclaimer"),
    link("Corrections", "/corrections"),
    link("About", "/about"),
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
