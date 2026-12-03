import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SitePageView } from "@/components/site/site-page-view";
import { getSitePageBySlug, getSiteStats } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getSitePageBySlug("about");
  return {
    title: page?.title ?? "About My Peptide Guide",
    description:
      page?.metaDescription ??
      "Who runs My Peptide Guide, why we built an independent peptide reference operated by Davnoot, and our strict no-commerce commitment.",
    alternates: {
      canonical: absoluteUrl("/about"),
    },
  };
}

export default async function AboutPage() {
  const [page, stats] = await Promise.all([
    getSitePageBySlug("about"),
    getSiteStats(),
  ]);

  if (!page) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      currentPath="/about"
      beforeBody={
        <section
          aria-label="Published database snapshot"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          <div className="card-surface p-4">
            <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-eyebrow">
              Compounds
            </p>
            <p className="mt-2 font-mono text-[28px] font-medium leading-none text-ink tabular-nums">
              {stats.totalPeptides}
            </p>
          </div>
          <div className="card-surface p-4">
            <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-eyebrow">
              Categories
            </p>
            <p className="mt-2 font-mono text-[28px] font-medium leading-none text-ink tabular-nums">
              {stats.totalGoals}
            </p>
          </div>
          <div className="card-surface p-4">
            <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-eyebrow">
              Glossary terms
            </p>
            <p className="mt-2 font-mono text-[28px] font-medium leading-none text-ink tabular-nums">
              {stats.totalGlossaryTerms}
            </p>
          </div>
          <div className="card-surface p-4">
            <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-eyebrow">
              Guides &amp; news
            </p>
            <p className="mt-2 font-mono text-[28px] font-medium leading-none text-ink tabular-nums">
              {stats.totalGuides + stats.totalNews}
            </p>
          </div>
        </section>
      }
      afterBody={
        <section
          aria-labelledby="about-standards-links"
          className="card-surface p-5 sm:p-6 space-y-4"
        >
          <h2 id="about-standards-links" className="heading-sub">
            Our published standards
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/methodology" className="btn btn-light btn-sm">
              Methodology
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href="/editorial-policy" className="btn btn-light btn-sm">
              Editorial policy
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href="/reviewers" className="btn btn-light btn-sm">
              Reviewers &amp; authors
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href="/corrections" className="btn btn-light btn-sm">
              Corrections log
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href="/contact" className="btn btn-dark btn-sm">
              Contact us
            </Link>
          </div>
        </section>
      }
    />
  );
}
