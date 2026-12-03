import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { PeptideModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { getPeptideBySlug } from "@/lib/data/peptides";
import type { PerVialPageDTO, PerVialPageSummaryDTO } from "@/lib/data/types";
import { isPerVialPublishable, listPerVialPages } from "@/lib/peptides/per-vial";

/**
 * Every published per-vial page. Only vial sizes that have an entry in a
 * published peptide's `perVialNotes`, set to published with enough notes, are
 * listed.
 */
export async function getPerVialPages(): Promise<PerVialPageSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find({
    status: "published",
    "perVialNotes.0": { $exists: true },
  })
    .select({ slug: 1, name: 1, legalStatus: 1, perVialNotes: 1 })
    .lean();

  return listPerVialPages(
    docs.map((doc) => ({
      slug: doc.slug,
      name: doc.name,
      legalStatus: doc.legalStatus,
      perVialNotes: (doc.perVialNotes ?? []).map((note) => ({
        vialMg: note.vialMg,
        waterMl: note.waterMl,
        targetDoseMcg: note.targetDoseMcg,
        syringeType: note.syringeType,
        metaDescription: note.metaDescription,
        notes: note.notes ?? "",
        status: note.status ?? "draft",
      })),
    })),
  );
}

export async function getPerVialPageSlugs(): Promise<string[]> {
  const pages = await getPerVialPages();
  return pages.map((page) => page.slug);
}

/**
 * Finds a page by its URL slug by looking it up in the published list, never
 * by splitting the slug: peptide names such as `bpc-157` already contain
 * hyphens and digits.
 */
export async function getPerVialPageBySlug(
  slug: string,
): Promise<PerVialPageDTO | null> {
  const pages = await getPerVialPages();
  const match = pages.find((page) => page.slug === slug);
  if (!match) return null;

  const peptide = await getPeptideBySlug(match.peptideSlug);
  if (!peptide) return null;
  const note = peptide.perVialNotes.find(
    (entry) => entry.vialMg === match.vialMg && isPerVialPublishable(entry),
  );
  if (!note) return null;

  return { ...match, peptide, note };
}

/** Published per-vial pages for one peptide, for links from its profile. */
export async function getPerVialPagesForPeptide(
  peptideSlug: string,
): Promise<PerVialPageSummaryDTO[]> {
  const pages = await getPerVialPages();
  return pages.filter((page) => page.peptideSlug === peptideSlug);
}
