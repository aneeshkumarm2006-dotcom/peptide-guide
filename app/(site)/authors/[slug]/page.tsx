import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PersonProfileView } from "@/components/site/person-profile-view";
import {
  getPersonBySlug,
  getPersonContributions,
  getPublishedPersonSlugs,
} from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface AuthorProfilePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedPersonSlugs("author");
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static build when DB is unavailable.
  }
  return [{ slug: "editorial-team" }];
}

export async function generateMetadata({
  params,
}: AuthorProfilePageProps): Promise<Metadata> {
  const { slug } = await params;
  const person = await getPersonBySlug(slug);

  if (!person || (person.role !== "author" && person.role !== "both")) {
    return { title: "Author not found" };
  }

  return {
    title: `${person.name} — Author`,
    description: person.bio.slice(0, 160),
    alternates: {
      canonical: absoluteUrl(`/authors/${person.slug}`),
    },
  };
}

export default async function AuthorProfilePage({
  params,
}: AuthorProfilePageProps) {
  const { slug } = await params;
  const person = await getPersonBySlug(slug);

  if (!person || (person.role !== "author" && person.role !== "both")) {
    notFound();
  }

  const contributions = await getPersonContributions(person.id, "author");

  return (
    <PersonProfileView
      person={person}
      mode="author"
      contributions={contributions}
    />
  );
}
