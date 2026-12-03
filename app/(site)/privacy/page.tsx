import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitePageView } from "@/components/site/site-page-view";
import { getSitePageBySlug } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getSitePageBySlug("privacy");
  return {
    title: page?.title ?? "Privacy policy",
    description:
      page?.metaDescription ??
      "Plain-English privacy policy for My Peptide Guide: newsletter emails, contact form retention, consent-gated analytics, Turnstile, and browser-only calculators.",
    alternates: {
      canonical: absoluteUrl("/privacy"),
    },
  };
}

export default async function PrivacyPage() {
  const page = await getSitePageBySlug("privacy");
  if (!page) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      currentPath="/privacy"
      afterBody={
        <div className="flex flex-wrap gap-3">
          <Link href="/terms" className="btn btn-light btn-sm">
            Terms of use
          </Link>
          <Link href="/contact" className="btn btn-light btn-sm">
            Data or privacy request
          </Link>
        </div>
      }
    />
  );
}
