import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SitePageView } from "@/components/site/site-page-view";
import { getSitePageBySlug } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getSitePageBySlug("editorial-policy");
  return {
    title: page?.title ?? "Editorial policy",
    description:
      page?.metaDescription ??
      "Sourcing standards, clinical review workflow, banned claims, AI-tool use disclosure, and corrections policy for My Peptide Guide.",
    alternates: {
      canonical: absoluteUrl("/editorial-policy"),
    },
  };
}

export default async function EditorialPolicyPage() {
  const page = await getSitePageBySlug("editorial-policy");
  if (!page) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      currentPath="/editorial-policy"
      afterBody={
        <div className="flex flex-wrap gap-3">
          <Link href="/methodology" className="btn btn-dark btn-sm">
            See our grading methodology
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/reviewers" className="btn btn-light btn-sm">
            Reviewers &amp; authors
          </Link>
          <Link href="/corrections" className="btn btn-light btn-sm">
            Public corrections log
          </Link>
          <Link href="/medical-disclaimer" className="btn btn-light btn-sm">
            Medical disclaimer
          </Link>
        </div>
      }
    />
  );
}
