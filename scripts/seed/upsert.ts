import type { Types } from "mongoose";
import {
  AlternativeModel,
  BlendModel,
  ComparisonModel,
  CorrectionModel,
  GlossaryTermModel,
  GoalModel,
  PeptideModel,
  PersonModel,
  PostModel,
  RedirectModel,
  RegulatoryEntryModel,
  SitePageModel,
  StudyModel,
  ensureAllModelIndexes,
} from "@/lib/models/index";
import {
  SeedValidationError,
  type SeedDataset,
} from "@/scripts/seed/loader";

export interface SeedSummary {
  people: number;
  studies: number;
  peptides: number;
  regulatory: number;
  goals: number;
  blends: number;
  comparisons: number;
  glossary: number;
  posts: number;
  pages: number;
  alternatives: number;
  corrections: number;
  redirects: number;
}

async function buildSlugMap(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Mongoose model query projection for slug -> _id map
  model: { find: (...args: any[]) => any },
): Promise<Map<string, Types.ObjectId>> {
  const docs = (await model
    .find({})
    .select({ _id: 1, slug: 1 })
    .lean()) as Array<{ _id: Types.ObjectId; slug: string }>;

  const map = new Map<string, Types.ObjectId>();
  for (const doc of docs) {
    map.set(doc.slug, doc._id);
  }
  return map;
}

function resolveRef(
  slug: string | null | undefined,
  map: Map<string, Types.ObjectId>,
  targetName: string,
  filePath: string,
  field: string,
): Types.ObjectId | null {
  if (!slug) return null;
  const id = map.get(slug);
  if (!id) {
    throw new SeedValidationError(filePath, [
      `${field}: referenced ${targetName} slug "${slug}" does not exist`,
    ]);
  }
  return id;
}

function resolveRequiredRef(
  slug: string,
  map: Map<string, Types.ObjectId>,
  targetName: string,
  filePath: string,
  field: string,
): Types.ObjectId {
  const id = map.get(slug);
  if (!id) {
    throw new SeedValidationError(filePath, [
      `${field}: referenced ${targetName} slug "${slug}" does not exist`,
    ]);
  }
  return id;
}

function resolveRefList(
  slugs: readonly string[],
  map: Map<string, Types.ObjectId>,
  targetName: string,
  filePath: string,
  field: string,
): Types.ObjectId[] {
  return slugs.map((slug) =>
    resolveRequiredRef(slug, map, targetName, filePath, field),
  );
}

/**
 * Idempotently upserts a validated `SeedDataset` into MongoDB by slug (or `from`
 * for redirects) in two passes so circular cross-references resolve cleanly.
 */
export async function upsertSeedDataset(
  dataset: SeedDataset,
): Promise<SeedSummary> {
  await ensureAllModelIndexes();

  // Pass 1: upsert base documents without cross-collection ObjectId references.
  for (const { data } of dataset.people) {
    await PersonModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: data },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { data } of dataset.studies) {
    const { peptides: _peptides, ...rest } = data;
    void _peptides;
    await StudyModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: rest },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { data } of dataset.peptides) {
    const {
      regulatoryEntry: _reg,
      goals: _goals,
      relatedPeptides: _rel,
      studies: _studies,
      author: _author,
      reviewer: _reviewer,
      ...rest
    } = data;
    void _reg;
    void _goals;
    void _rel;
    void _studies;
    void _author;
    void _reviewer;

    await PeptideModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: rest },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { data } of dataset.goals) {
    const {
      peptides: _peptides,
      relatedGoals: _relatedGoals,
      author: _author,
      reviewer: _reviewer,
      ...rest
    } = data;
    void _peptides;
    void _relatedGoals;
    void _author;
    void _reviewer;

    await GoalModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: rest },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { data } of dataset.glossary) {
    const {
      related: _related,
      author: _author,
      reviewer: _reviewer,
      ...rest
    } = data;
    void _related;
    void _author;
    void _reviewer;

    await GlossaryTermModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: rest },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { data } of dataset.posts) {
    const {
      author: _author,
      reviewer: _reviewer,
      relatedPeptides: _relatedPeptides,
      relatedPosts: _relatedPosts,
      studies: _studies,
      ...rest
    } = data;
    void _author;
    void _reviewer;
    void _relatedPeptides;
    void _relatedPosts;
    void _studies;

    await PostModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: rest },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { data } of dataset.pages) {
    await SitePageModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: data },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { data } of dataset.corrections) {
    await CorrectionModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: data },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { data } of dataset.redirects) {
    await RedirectModel.findOneAndUpdate(
      { from: data.from },
      { $set: data },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  // Build slug -> ObjectId lookup maps (includes existing DB documents + Pass 1 upserts).
  const [personMap, studyMap, peptideMap, goalMap, glossaryMap, postMap] =
    await Promise.all([
      buildSlugMap(PersonModel),
      buildSlugMap(StudyModel),
      buildSlugMap(PeptideModel),
      buildSlugMap(GoalModel),
      buildSlugMap(GlossaryTermModel),
      buildSlugMap(PostModel),
    ]);

  // Upsert collections with required peptide refs (regulatory, blends, comparisons).
  for (const { filePath, data } of dataset.regulatory) {
    const peptideId = resolveRequiredRef(
      data.peptide,
      peptideMap,
      "peptide",
      filePath,
      "peptide",
    );
    await RegulatoryEntryModel.findOneAndUpdate(
      { slug: data.slug },
      { $set: { ...data, peptide: peptideId } },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { filePath, data } of dataset.blends) {
    const components = data.components.map((component, idx) => ({
      peptide: resolveRequiredRef(
        component.peptide,
        peptideMap,
        "peptide",
        filePath,
        `components[${idx}].peptide`,
      ),
      mg: component.mg,
    }));

    await BlendModel.findOneAndUpdate(
      { slug: data.slug },
      {
        $set: {
          ...data,
          components,
          studies: data.studies.map((studySlug) =>
            resolveRequiredRef(studySlug, studyMap, "study", filePath, "studies"),
          ),
          author: resolveRef(data.author, personMap, "person", filePath, "author"),
          reviewer: resolveRef(
            data.reviewer,
            personMap,
            "person",
            filePath,
            "reviewer",
          ),
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { filePath, data } of dataset.comparisons) {
    const { relatedComparisons: _rel, ...rest } = data;
    void _rel;
    await ComparisonModel.findOneAndUpdate(
      { slug: data.slug },
      {
        $set: {
          ...rest,
          peptideA: resolveRequiredRef(
            data.peptideA,
            peptideMap,
            "peptide",
            filePath,
            "peptideA",
          ),
          peptideB: resolveRequiredRef(
            data.peptideB,
            peptideMap,
            "peptide",
            filePath,
            "peptideB",
          ),
          author: resolveRef(data.author, personMap, "person", filePath, "author"),
          reviewer: resolveRef(
            data.reviewer,
            personMap,
            "person",
            filePath,
            "reviewer",
          ),
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  for (const { filePath, data } of dataset.alternatives) {
    const peptideId = resolveRequiredRef(
      data.peptide,
      peptideMap,
      "peptide",
      filePath,
      "peptide",
    );
    await AlternativeModel.findOneAndUpdate(
      { peptide: peptideId },
      { $set: { ...data, peptide: peptideId } },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
  }

  const [regulatoryMap, comparisonMap] = await Promise.all([
    buildSlugMap(RegulatoryEntryModel),
    buildSlugMap(ComparisonModel),
  ]);

  // Pass 2: link all cross-references now that every document exists.
  for (const { filePath, data } of dataset.studies) {
    await StudyModel.updateOne(
      { slug: data.slug },
      {
        $set: {
          peptides: resolveRefList(
            data.peptides,
            peptideMap,
            "peptide",
            filePath,
            "peptides",
          ),
        },
      },
    );
  }

  for (const { filePath, data } of dataset.peptides) {
    await PeptideModel.updateOne(
      { slug: data.slug },
      {
        $set: {
          regulatoryEntry: resolveRef(
            data.regulatoryEntry,
            regulatoryMap,
            "regulatory entry",
            filePath,
            "regulatoryEntry",
          ),
          goals: resolveRefList(data.goals, goalMap, "goal", filePath, "goals"),
          relatedPeptides: resolveRefList(
            data.relatedPeptides,
            peptideMap,
            "peptide",
            filePath,
            "relatedPeptides",
          ),
          studies: resolveRefList(
            data.studies,
            studyMap,
            "study",
            filePath,
            "studies",
          ),
          author: resolveRef(data.author, personMap, "person", filePath, "author"),
          reviewer: resolveRef(
            data.reviewer,
            personMap,
            "person",
            filePath,
            "reviewer",
          ),
        },
      },
    );
  }

  for (const { filePath, data } of dataset.goals) {
    await GoalModel.updateOne(
      { slug: data.slug },
      {
        $set: {
          peptides: resolveRefList(
            data.peptides,
            peptideMap,
            "peptide",
            filePath,
            "peptides",
          ),
          relatedGoals: resolveRefList(
            data.relatedGoals,
            goalMap,
            "goal",
            filePath,
            "relatedGoals",
          ),
          author: resolveRef(data.author, personMap, "person", filePath, "author"),
          reviewer: resolveRef(
            data.reviewer,
            personMap,
            "person",
            filePath,
            "reviewer",
          ),
        },
      },
    );
  }

  for (const { filePath, data } of dataset.comparisons) {
    await ComparisonModel.updateOne(
      { slug: data.slug },
      {
        $set: {
          relatedComparisons: resolveRefList(
            data.relatedComparisons,
            comparisonMap,
            "comparison",
            filePath,
            "relatedComparisons",
          ),
        },
      },
    );
  }

  for (const { filePath, data } of dataset.glossary) {
    await GlossaryTermModel.updateOne(
      { slug: data.slug },
      {
        $set: {
          related: resolveRefList(
            data.related,
            glossaryMap,
            "glossary term",
            filePath,
            "related",
          ),
          author: resolveRef(data.author, personMap, "person", filePath, "author"),
          reviewer: resolveRef(
            data.reviewer,
            personMap,
            "person",
            filePath,
            "reviewer",
          ),
        },
      },
    );
  }

  for (const { filePath, data } of dataset.posts) {
    await PostModel.updateOne(
      { slug: data.slug },
      {
        $set: {
          author: resolveRef(data.author, personMap, "person", filePath, "author"),
          reviewer: resolveRef(
            data.reviewer,
            personMap,
            "person",
            filePath,
            "reviewer",
          ),
          relatedPeptides: resolveRefList(
            data.relatedPeptides,
            peptideMap,
            "peptide",
            filePath,
            "relatedPeptides",
          ),
          relatedPosts: resolveRefList(
            data.relatedPosts,
            postMap,
            "post",
            filePath,
            "relatedPosts",
          ),
          studies: resolveRefList(
            data.studies,
            studyMap,
            "study",
            filePath,
            "studies",
          ),
        },
      },
    );
  }

  return {
    people: dataset.people.length,
    studies: dataset.studies.length,
    peptides: dataset.peptides.length,
    regulatory: dataset.regulatory.length,
    goals: dataset.goals.length,
    blends: dataset.blends.length,
    comparisons: dataset.comparisons.length,
    glossary: dataset.glossary.length,
    posts: dataset.posts.length,
    pages: dataset.pages.length,
    alternatives: dataset.alternatives.length,
    corrections: dataset.corrections.length,
    redirects: dataset.redirects.length,
  };
}
