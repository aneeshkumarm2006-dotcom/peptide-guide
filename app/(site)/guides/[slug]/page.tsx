import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostDetailView } from "@/components/site/post-detail-view";
import { getPostBySlug, getPublishedPostSlugs } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface GuideDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedPostSlugs("guide");
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  return [{ slug: "how-to-reconstitute-peptides" }];
}

export async function generateMetadata({
  params,
}: GuideDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug, "guide");
  if (!post) {
    return { title: "Guide not found" };
  }

  return {
    title: post.title,
    description: post.metaDescription?.trim() || post.dek,
    alternates: {
      canonical: absoluteUrl(`/guides/${post.slug}`),
    },
  };
}

export default async function GuideDetailPage({
  params,
}: GuideDetailPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug, "guide");

  if (!post) {
    notFound();
  }

  return <PostDetailView post={post} />;
}
