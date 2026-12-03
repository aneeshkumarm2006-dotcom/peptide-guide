import { cacheLife, cacheTag } from "next/cache";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db";
import {
  ComparisonModel,
  GlossaryTermModel,
  GoalModel,
  PeptideModel,
  PersonModel,
  PostModel,
} from "@/lib/models/index";
import "@/lib/models/index";
import { toIsoString } from "@/lib/data/formatters";
import { serializePerson } from "@/lib/data/serializers";
import { CACHE_TAGS } from "@/lib/data/tags";
import type { PersonContributionDTO, PersonDTO } from "@/lib/data/types";

export async function getPublishedPeople(
  roleFilter?: "author" | "reviewer",
): Promise<PersonDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.people);

  await connectToDatabase();
  const query: Record<string, unknown> = { status: "published" };
  if (roleFilter === "author") {
    query.role = { $in: ["author", "both"] };
  } else if (roleFilter === "reviewer") {
    query.role = { $in: ["reviewer", "both"] };
  }

  const docs = await PersonModel.find(query).sort({ name: 1 }).lean();
  return docs.map(serializePerson);
}

export async function getPublishedPersonSlugs(
  roleFilter?: "author" | "reviewer",
): Promise<string[]> {
  const people = await getPublishedPeople(roleFilter);
  return people.map((person) => person.slug);
}

export async function getPersonBySlug(slug: string): Promise<PersonDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.people, CACHE_TAGS.person(slug));

  await connectToDatabase();
  const doc = await PersonModel.findOne({ slug, status: "published" }).lean();
  if (!doc) return null;
  return serializePerson(doc);
}

/**
 * Returns published content authored or medically reviewed by a given person,
 * sorted alphabetically by section priority then title.
 */
export async function getPersonContributions(
  personId: string,
  field: "author" | "reviewer",
): Promise<PersonContributionDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(
    CACHE_TAGS.people,
    CACHE_TAGS.peptides,
    CACHE_TAGS.goals,
    CACHE_TAGS.comparisons,
    CACHE_TAGS.glossary,
    CACHE_TAGS.posts,
  );

  if (!Types.ObjectId.isValid(personId)) {
    return [];
  }

  await connectToDatabase();
  const oid = new Types.ObjectId(personId);
  const filter = { [field]: oid, status: "published" as const };

  const [peptides, goals, comparisons, glossaryTerms, posts] = await Promise.all([
    PeptideModel.find(filter)
      .sort({ name: 1 })
      .select({ name: 1, slug: 1, lastReviewed: 1, updatedAt: 1 })
      .lean(),
    GoalModel.find(filter)
      .sort({ displayOrder: 1, name: 1 })
      .select({ name: 1, slug: 1, lastReviewed: 1, updatedAt: 1 })
      .lean(),
    ComparisonModel.find(filter)
      .sort({ title: 1 })
      .select({ title: 1, slug: 1, lastReviewed: 1, updatedAt: 1 })
      .lean(),
    GlossaryTermModel.find(filter)
      .sort({ term: 1 })
      .select({ term: 1, slug: 1, lastReviewed: 1, updatedAt: 1 })
      .lean(),
    PostModel.find(filter)
      .sort({ publishedAt: -1, title: 1 })
      .select({ title: 1, slug: 1, type: 1, lastReviewed: 1, publishedAt: 1, updatedAt: 1 })
      .lean(),
  ]);

  const items: PersonContributionDTO[] = [
    ...peptides.map((doc) => ({
      kind: "peptide" as const,
      kindLabel: "Peptide profile",
      title: doc.name,
      slug: doc.slug,
      href: `/peptides/${doc.slug}`,
      date: toIsoString(field === "reviewer" ? doc.lastReviewed : doc.updatedAt),
    })),
    ...goals.map((doc) => ({
      kind: "goal" as const,
      kindLabel: "Category",
      title: `Peptides for ${doc.name}`,
      slug: doc.slug,
      href: `/categories/${doc.slug}`,
      date: toIsoString(field === "reviewer" ? doc.lastReviewed : doc.updatedAt),
    })),
    ...comparisons.map((doc) => ({
      kind: "comparison" as const,
      kindLabel: "Comparison",
      title: doc.title,
      slug: doc.slug,
      href: `/compare/${doc.slug}`,
      date: toIsoString(field === "reviewer" ? doc.lastReviewed : doc.updatedAt),
    })),
    ...posts.map((doc) => ({
      kind: doc.type === "news" ? ("news" as const) : ("guide" as const),
      kindLabel: doc.type === "news" ? "News update" : "Guide",
      title: doc.title,
      slug: doc.slug,
      href: `/${doc.type === "news" ? "news" : "guides"}/${doc.slug}`,
      date: toIsoString(
        field === "reviewer"
          ? doc.lastReviewed
          : (doc.publishedAt ?? doc.updatedAt),
      ),
    })),
    ...glossaryTerms.map((doc) => ({
      kind: "glossary" as const,
      kindLabel: "Glossary term",
      title: doc.term,
      slug: doc.slug,
      href: `/glossary/${doc.slug}`,
      date: toIsoString(field === "reviewer" ? doc.lastReviewed : doc.updatedAt),
    })),
  ];

  return items;
}
