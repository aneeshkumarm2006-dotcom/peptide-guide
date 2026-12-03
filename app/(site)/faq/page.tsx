import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SitePageView } from "@/components/site/site-page-view";
import { getSitePageBySlug } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getSitePageBySlug("faq");
  return {
    title: page?.title ?? "Frequently asked questions",
    description:
      page?.metaDescription ??
      "Answers to common questions about My Peptide Guide: peptides, A–D evidence grades, legal-status badges, dosing calculators, medical review, and our no-commerce rule.",
    alternates: {
      canonical: absoluteUrl("/faq"),
    },
  };
}

export default async function FaqPage() {
  const page = await getSitePageBySlug("faq");
  if (!page) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      currentPath="/faq"
      hideToc
      afterBody={
        <section
          aria-labelledby="faq-next-steps"
          className="card-surface p-5 sm:p-6 space-y-4"
        >
          <h2 id="faq-next-steps" className="heading-sub">
            Still looking for an answer?
          </h2>
          <p className="prose-measure text-[15px] leading-[1.6] text-body">
            Browse the A–Z peptide index, check a primary regulatory status, or
            send an editorial question through our contact form.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/peptides" className="btn btn-dark btn-sm">
              Browse peptides
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href="/tools/legal-status" className="btn btn-light btn-sm">
              Legal-status tracker
            </Link>
            <Link href="/methodology" className="btn btn-light btn-sm">
              Methodology
            </Link>
            <Link href="/contact" className="btn btn-light btn-sm">
              Contact us
            </Link>
          </div>
        </section>
      }
    />
  );
}
