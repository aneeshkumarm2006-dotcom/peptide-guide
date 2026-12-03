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

interface ReviewerProfilePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedPersonSlugs("reviewer");
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static build when DB is unavailable.
  }
  // Placeholder slug while D2 appointment is pending; renders true 404.
  return [{ slug: "_pending" }];
}

export async function generateMetadata({
  params,
}: ReviewerProfilePageProps): Promise<Metadata> {
  const { slug } = await params;
  const person = await getPersonBySlug(slug);

  if (!person || (person.role !== "reviewer" && person.role !== "both")) {
    return { title: "Reviewer not found" };
  }

  const label = person.credentials
    ? `${person.name}, ${person.credentials}`
    : person.name;

  return {
    title: `${label} — Medical Reviewer`,
    description: person.bio.slice(0, 160),
    alternates: {
      canonical: absoluteUrl(`/reviewers/${person.slug}`),
    },
  };
}

export default async function ReviewerProfilePage({
  params,
}: ReviewerProfilePageProps) {
  const { slug } = await params;
  const person = await getPersonBySlug(slug);

  if (!person || (person.role !== "reviewer" && person.role !== "both")) {
    notFound();
  }

  const contributions = await getPersonContributions(person.id, "reviewer");

  return (
    <PersonProfileView
      person={person}
      mode="reviewer"
      contributions={contributions}
    />
  );
}
