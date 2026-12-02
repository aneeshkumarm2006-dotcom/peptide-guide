import { describe, expect, it } from "vitest";
import { searchWithFuse } from "@/lib/search/fuse";
import type { SearchIndexDocument } from "@/lib/search/types";

const FIXTURE_DOCS: SearchIndexDocument[] = [
  {
    type: "peptide",
    slug: "semaglutide",
    title: "Semaglutide",
    aliases: ["Ozempic", "Wegovy", "GLP-1 receptor agonist"],
    subtitle: "Prescription GLP-1 receptor agonist with Grade A trial evidence.",
    href: "/peptides/semaglutide",
    category: "GLP-1 & metabolic",
    evidenceGrade: "A",
    legalStatus: "approved",
  },
  {
    type: "glossary",
    slug: "reconstitution",
    title: "Reconstitution",
    aliases: ["reconstituting", "mixing lyophilized peptides"],
    subtitle: "Dissolving freeze-dried peptide powder in a measured diluent.",
    href: "/glossary/reconstitution",
  },
  {
    type: "post",
    slug: "how-to-reconstitute-peptides",
    title: "How peptide reconstitution maths works",
    aliases: [],
    subtitle: "Step-by-step walkthrough of concentration arithmetic.",
    href: "/guides/how-to-reconstitute-peptides",
    postType: "guide",
  },
];

describe("Fuse.js fallback search", () => {
  it("matches peptide prefix 'sem' and aliases like 'Wegovy'", () => {
    const prefixHits = searchWithFuse("sem", { documents: FIXTURE_DOCS });
    expect(prefixHits[0]?.slug).toBe("semaglutide");
    expect(prefixHits[0]?.type).toBe("peptide");

    const aliasHits = searchWithFuse("Wegovy", { documents: FIXTURE_DOCS });
    expect(aliasHits[0]?.slug).toBe("semaglutide");
  });

  it("matches glossary terms and supports entity type filtering", () => {
    const glossaryHits = searchWithFuse("reconst", {
      type: "glossary",
      documents: FIXTURE_DOCS,
    });
    expect(glossaryHits).toHaveLength(1);
    expect(glossaryHits[0]?.slug).toBe("reconstitution");

    expect(searchWithFuse("   ", { documents: FIXTURE_DOCS })).toEqual([]);
  });
});
