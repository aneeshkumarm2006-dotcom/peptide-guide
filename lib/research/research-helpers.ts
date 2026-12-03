/** URL of one research summary. */
export function researchHref(studySlug: string): string {
  return `/research/${studySlug}`;
}

/** PubMed IDs named in `[^pmid-…]` markers inside a summary, in order of first use. */
export function extractCitedPmids(markdown: string): string[] {
  const found: string[] = [];
  for (const match of markdown.matchAll(/\[\^pmid-(\d+)\]/gi)) {
    const pmid = match[1];
    if (pmid && !found.includes(pmid)) found.push(pmid);
  }
  return found;
}

/** Plain-English label for a study design, shown beside the sample size. */
export function studyTypeLabel(type: string): string {
  switch (type) {
    case "RCT":
      return "Randomised controlled trial";
    case "Observational":
      return "Observational study";
    case "Animal":
      return "Animal study";
    case "In vitro":
      return "Laboratory study";
    default:
      return type;
  }
}
