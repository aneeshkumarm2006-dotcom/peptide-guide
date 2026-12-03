import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import {
  StudyModel,
  type PeptideDocument,
  type StudyDocument,
} from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { sortPeptidesApprovedFirst } from "@/lib/data/formatters";
import {
  serializePeptideSummary,
  serializeStudy,
} from "@/lib/data/serializers";
import type { PeptideSummaryDTO, StudyDTO } from "@/lib/data/types";
import { extractCitedPmids } from "@/lib/research/research-helpers";

export interface ResearchSummaryItemDTO {
  slug: string;
  headline: string;
  shortName?: string;
  journal?: string;
  year: number;
  type: StudyDTO["type"];
  sampleSize: string;
  peptides: Array<{ slug: string; name: string }>;
}

export interface ResearchSummaryDetailDTO extends ResearchSummaryItemDTO {
  metaDescription?: string;
  summary: string;
  study: StudyDTO;
  /** Other studies the write-up cites, found by PMID. */
  citedStudies: StudyDTO[];
  peptideDetails: PeptideSummaryDTO[];
  updatedAt: string;
}

/** A study is published as a research summary once it has write-up text. */
const HAS_SUMMARY_FILTER = { summary: { $exists: true, $nin: ["", null] } } as const;

function populatedPeptides(doc: StudyDocument): PeptideDocument[] {
  const raw = (doc.peptides ?? []) as unknown as Array<
    PeptideDocument | { _id: unknown }
  >;
  return raw.filter(
    (item): item is PeptideDocument =>
      typeof item === "object" &&
      item !== null &&
      "slug" in item &&
      (item as PeptideDocument).status === "published",
  );
}

function toItem(doc: StudyDocument): ResearchSummaryItemDTO {
  return {
    slug: doc.slug,
    headline: doc.summaryHeadline?.trim() || doc.title,
    shortName: doc.shortName,
    journal: doc.journal,
    year: doc.year,
    type: doc.type,
    sampleSize: doc.sampleSize,
    peptides: sortPeptidesApprovedFirst(populatedPeptides(doc)).map((peptide) => ({
      slug: peptide.slug,
      name: peptide.name,
    })),
  };
}

export async function getResearchSummaries(): Promise<ResearchSummaryItemDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.studies, CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await StudyModel.find(HAS_SUMMARY_FILTER)
    .populate({ path: "peptides", match: { status: "published" } })
    .sort({ year: -1, title: 1 })
    .lean();

  return docs
    .filter((doc) => Boolean(doc.summary?.trim()))
    .map((doc) => toItem(doc));
}

/** Studies for the given PMIDs, in the order the PMIDs were passed. Unknown IDs are skipped. */
export async function getStudiesByPmids(
  pmids: readonly string[],
): Promise<StudyDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.studies);

  const unique = Array.from(new Set(pmids));
  if (unique.length === 0) return [];

  await connectToDatabase();
  const docs = await StudyModel.find({ pmid: { $in: unique } }).lean();
  return unique
    .map((pmid) => docs.find((doc) => doc.pmid === pmid))
    .filter((doc): doc is NonNullable<typeof doc> => Boolean(doc))
    .map(serializeStudy);
}

export async function getResearchSummarySlugs(): Promise<string[]> {
  const items = await getResearchSummaries();
  return items.map((item) => item.slug);
}

export async function getResearchSummaryBySlug(
  slug: string,
): Promise<ResearchSummaryDetailDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.studies, CACHE_TAGS.peptides);

  await connectToDatabase();
  const doc = await StudyModel.findOne({ slug, ...HAS_SUMMARY_FILTER })
    .populate({ path: "peptides", match: { status: "published" } })
    .lean();
  if (!doc || !doc.summary?.trim()) return null;

  const cited = extractCitedPmids(doc.summary).filter((pmid) => pmid !== doc.pmid);
  const citedDocs =
    cited.length > 0 ? await StudyModel.find({ pmid: { $in: cited } }).lean() : [];
  // Keep the order the write-up first mentions them in.
  const citedStudies = cited
    .map((pmid) => citedDocs.find((item) => item.pmid === pmid))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map(serializeStudy);

  return {
    ...toItem(doc),
    metaDescription: doc.summaryMetaDescription,
    summary: doc.summary,
    study: serializeStudy(doc),
    citedStudies,
    peptideDetails: sortPeptidesApprovedFirst(
      populatedPeptides(doc).map(serializePeptideSummary),
    ),
    updatedAt: (doc.updatedAt ?? new Date(0)).toISOString(),
  };
}
