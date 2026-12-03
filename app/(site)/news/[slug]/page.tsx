import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostDetailView } from "@/components/site/post-detail-view";
import { getPostBySlug, getPublishedPostSlugs } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface NewsDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedPostSlugs("news");
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  return [{ slug: "hhs-draft-503a-peptide-policy-october-2026" }];
}

export async function generateMetadata({
  params,
}: NewsDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug, "news");
  if (!post) {
    return { title: "Update not found" };
  }

  return {
    title: post.title,
    description: post.metaDescription?.trim() || post.dek,
    alternates: {
      canonical: absoluteUrl(`/news/${post.slug}`),
    },
  };
}

export default async function NewsDetailPage({ params }: NewsDetailPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug, "news");

  if (!post) {
    notFound();
  }

  return <PostDetailView post={post} />;
}
