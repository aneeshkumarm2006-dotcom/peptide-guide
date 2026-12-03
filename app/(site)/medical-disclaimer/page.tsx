import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SitePageView } from "@/components/site/site-page-view";
import { getSitePageBySlug } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getSitePageBySlug("medical-disclaimer");
  return {
    title: page?.title ?? "Medical disclaimer",
    description:
      page?.metaDescription ??
      "Educational-use medical disclaimer for My Peptide Guide: maths not prescriptions, unapproved research compounds, individual variation, and regulatory limits.",
    alternates: {
      canonical: absoluteUrl("/medical-disclaimer"),
    },
  };
}

export default async function MedicalDisclaimerPage() {
  const page = await getSitePageBySlug("medical-disclaimer");
  if (!page) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      currentPath="/medical-disclaimer"
      afterBody={
        <div className="flex flex-wrap gap-3">
          <Link href="/editorial-policy" className="btn btn-light btn-sm">
            Editorial policy
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link href="/tools/legal-status" className="btn btn-light btn-sm">
            Legal-status tracker
          </Link>
          <Link href="/terms" className="btn btn-light btn-sm">
            Terms of use
          </Link>
        </div>
      }
    />
  );
}
