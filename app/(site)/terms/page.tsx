import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitePageView } from "@/components/site/site-page-view";
import { getSitePageBySlug } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getSitePageBySlug("terms");
  return {
    title: page?.title ?? "Terms of use",
    description:
      page?.metaDescription ??
      "Terms of use for My Peptide Guide, operated by Davnoot: 18+ age requirement, educational-only medical and calculator terms, and acceptable use.",
    alternates: {
      canonical: absoluteUrl("/terms"),
    },
  };
}

export default async function TermsPage() {
  const page = await getSitePageBySlug("terms");
  if (!page) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      currentPath="/terms"
      afterBody={
        <div className="flex flex-wrap gap-3">
          <Link href="/medical-disclaimer" className="btn btn-light btn-sm">
            Medical disclaimer
          </Link>
          <Link href="/privacy" className="btn btn-light btn-sm">
            Privacy policy
          </Link>
          <Link href="/contact" className="btn btn-light btn-sm">
            Contact us
          </Link>
        </div>
      }
    />
  );
}
