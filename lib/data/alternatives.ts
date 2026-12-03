import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { AlternativeModel, GoalModel, PeptideModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { countWords } from "@/lib/data/formatters";
import { getPeptideBySlug } from "@/lib/data/peptides";
import { serializePeptideSummary } from "@/lib/data/serializers";
import type {
  GoalRefDTO,
  PeptideDetailDTO,
  PeptideSummaryDTO,
} from "@/lib/data/types";
import {
  ALTERNATIVES_MIN_WORDS,
  LEGAL_STATUS_PRIORITY,
} from "@/lib/schemas/index";

export interface AlternativeCandidateDTO extends PeptideSummaryDTO {
  /** Goal hubs this peptide shares with the page's peptide. */
  sharedGoals: GoalRefDTO[];
}

export interface AlternativesPageDTO {
  peptide: PeptideDetailDTO;
  metaDescription?: string;
  body: string;
  candidates: AlternativeCandidateDTO[];
  sharedGoalCount: number;
}

/**
 * A page publishes when its prose is published, long enough, and the database
 * names at least one other published peptide with a goal in common. The
 * candidates are not written by hand: they come from goal overlap.
 */
async function loadAlternatives(
  peptideSlug: string,
): Promise<{
  body: string;
  metaDescription?: string;
  candidates: AlternativeCandidateDTO[];
  sharedGoalCount: number;
} | null> {
  await connectToDatabase();
  const peptideDoc = await PeptideModel.findOne({
    slug: peptideSlug,
    status: "published",
  })
    .select({ _id: 1, goals: 1 })
    .lean();
  if (!peptideDoc) return null;

  const prose = await AlternativeModel.findOne({
    peptide: peptideDoc._id,
    status: "published",
  }).lean();
  if (!prose || countWords(prose.body) < ALTERNATIVES_MIN_WORDS) return null;

  const ownGoalIds = (peptideDoc.goals ?? []).map((id) => String(id));
  const goalDocs = await GoalModel.find({
    status: "published",
    $or: [{ peptides: peptideDoc._id }, { _id: { $in: ownGoalIds } }],
  })
    .select({ name: 1, slug: 1, peptides: 1, displayOrder: 1 })
    .sort({ displayOrder: 1, name: 1 })
    .lean();
  if (goalDocs.length === 0) return null;

  const goalIds = goalDocs.map((goal) => goal._id);
  const goalMemberIds = goalDocs.flatMap((goal) =>
    (goal.peptides ?? []).map((id) => String(id)),
  );
  const candidateDocs = await PeptideModel.find({
    status: "published",
    _id: { $ne: peptideDoc._id },
    $or: [{ _id: { $in: goalMemberIds } }, { goals: { $in: goalIds } }],
  }).lean();

  const candidates: AlternativeCandidateDTO[] = candidateDocs.map((doc) => {
    const candidateId = String(doc._id);
    const candidateGoalIds = new Set((doc.goals ?? []).map((id) => String(id)));
    const sharedGoals = goalDocs
      .filter(
        (goal) =>
          (goal.peptides ?? []).some((id) => String(id) === candidateId) ||
          candidateGoalIds.has(String(goal._id)),
      )
      .map((goal) => ({
        id: String(goal._id),
        name: goal.name,
        slug: goal.slug,
      }));
    return { ...serializePeptideSummary(doc), sharedGoals };
  });

  // Approved medicines first, then the most goals in common, then A to Z.
  candidates.sort(
    (a, b) =>
      LEGAL_STATUS_PRIORITY[a.legalStatus] -
        LEGAL_STATUS_PRIORITY[b.legalStatus] ||
      b.sharedGoals.length - a.sharedGoals.length ||
      a.name.localeCompare(b.name),
  );
  if (candidates.length === 0) return null;

  return {
    body: prose.body,
    metaDescription: prose.metaDescription,
    candidates,
    sharedGoalCount: goalDocs.length,
  };
}

/** Peptides that have a published alternatives page. */
export async function getAlternativesSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides, CACHE_TAGS.goals);

  await connectToDatabase();
  const prose = await AlternativeModel.find({ status: "published" })
    .populate({ path: "peptide", select: "slug status", match: { status: "published" } })
    .lean();

  const slugs: string[] = [];
  for (const doc of prose) {
    const peptide = doc.peptide as unknown as { slug?: string } | null;
    if (!peptide?.slug || countWords(doc.body) < ALTERNATIVES_MIN_WORDS) continue;
    if (await loadAlternatives(peptide.slug)) slugs.push(peptide.slug);
  }
  return slugs.sort((a, b) => a.localeCompare(b));
}

export async function getAlternativesBySlug(
  slug: string,
): Promise<AlternativesPageDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(
    CACHE_TAGS.peptides,
    CACHE_TAGS.peptide(slug),
    CACHE_TAGS.goals,
    CACHE_TAGS.studies,
  );

  const [peptide, loaded] = await Promise.all([
    getPeptideBySlug(slug),
    loadAlternatives(slug),
  ]);
  if (!peptide || !loaded) return null;
  return { peptide, ...loaded };
}
