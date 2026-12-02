import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { GlossaryTermModel, PeptideModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import type { AutoLinkEntry } from "@/lib/data/types";

/**
 * Returns the canonical list of published peptides and glossary terms (plus
 * their aliases / aka labels) for first-mention Markdown auto-linking.
 */
export async function getAutoLinkCatalog(): Promise<AutoLinkEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.autolink, CACHE_TAGS.peptides, CACHE_TAGS.glossary);

  await connectToDatabase();

  const [peptides, terms] = await Promise.all([
    PeptideModel.find({ status: "published" })
      .select({ name: 1, slug: 1, aliases: 1, _id: 0 })
      .sort({ name: 1 })
      .lean(),
    GlossaryTermModel.find({ status: "published" })
      .select({ term: 1, slug: 1, aka: 1, _id: 0 })
      .sort({ term: 1 })
      .lean(),
  ]);

  const entries: AutoLinkEntry[] = [];

  for (const peptide of peptides) {
    const phrases = Array.from(
      new Set(
        [peptide.name, ...(peptide.aliases ?? [])]
          .map((item) => item.trim())
          .filter((item) => item.length >= 2),
      ),
    );
    if (phrases.length > 0) {
      entries.push({
        type: "peptide",
        slug: peptide.slug,
        label: peptide.name,
        phrases,
        href: `/peptides/${peptide.slug}`,
      });
    }
  }

  for (const term of terms) {
    const phrases = Array.from(
      new Set(
        [term.term, ...(term.aka ?? [])]
          .map((item) => item.trim())
          .filter((item) => item.length >= 2),
      ),
    );
    if (phrases.length > 0) {
      entries.push({
        type: "glossary",
        slug: term.slug,
        label: term.term,
        phrases,
        href: `/glossary/${term.slug}`,
      });
    }
  }

  return entries;
}
