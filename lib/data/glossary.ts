import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { GlossaryTermModel, PeptideModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import {
  serializeGlossaryDetail,
  serializeGlossarySummary,
  serializePeptideSummary,
} from "@/lib/data/serializers";
import type {
  GlossaryTermDetailDTO,
  GlossaryTermSummaryDTO,
  PeptideSummaryDTO,
} from "@/lib/data/types";
import { findPeptidesMentioningTerm } from "@/lib/glossary/glossary-helpers";

export async function getPublishedGlossaryTerms(): Promise<
  GlossaryTermSummaryDTO[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.glossary);

  await connectToDatabase();
  const docs = await GlossaryTermModel.find({ status: "published" })
    .sort({ term: 1 })
    .lean();

  return docs.map(serializeGlossarySummary);
}

export async function getPublishedGlossarySlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.glossary);

  await connectToDatabase();
  const docs = await GlossaryTermModel.find({ status: "published" })
    .select({ slug: 1, _id: 0 })
    .sort({ slug: 1 })
    .lean();

  return docs.map((doc) => doc.slug);
}

export async function getGlossaryTermBySlug(
  slug: string,
): Promise<GlossaryTermDetailDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.glossary, CACHE_TAGS.glossaryTerm(slug));

  await connectToDatabase();
  const doc = await GlossaryTermModel.findOne({ slug, status: "published" })
    .populate({
      path: "related",
      match: { status: "published" },
    })
    .populate({ path: "author", match: { status: "published" } })
    .populate({ path: "reviewer", match: { status: "published" } })
    .lean();

  if (!doc) return null;
  return serializeGlossaryDetail(doc);
}

/**
 * Finds published peptide profiles whose structured copy or Markdown body
 * mentions a glossary term or any of its aliases (`aka`), ordered approved-first.
 */
export async function getPeptidesMentioningGlossaryTerm(term: {
  slug: string;
  term: string;
  aka: readonly string[];
}): Promise<PeptideSummaryDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(
    CACHE_TAGS.peptides,
    CACHE_TAGS.glossary,
    CACHE_TAGS.glossaryTerm(term.slug),
  );

  await connectToDatabase();
  const docs = await PeptideModel.find({ status: "published" })
    .sort({ name: 1 })
    .lean();

  const candidates = docs.map((doc) => ({
    summary: serializePeptideSummary(doc),
    searchableText: [
      doc.name,
      ...(doc.aliases ?? []),
      doc.chemicalClass ?? "",
      doc.summary,
      doc.mechanism,
      doc.evidenceSummary ?? "",
      ...(doc.keyTakeaways ?? []),
      doc.storageDry,
      doc.storageMixed,
      doc.body,
      ...(doc.faqs ?? []).flatMap((f) => [f.question, f.answer]),
    ].join("\n"),
  }));

  return findPeptidesMentioningTerm(term, candidates);
}
