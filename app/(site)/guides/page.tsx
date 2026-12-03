import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Calculator, Clock, Newspaper } from "lucide-react";
import { PageShell } from "@/components/site/page-shell";
import {
  formatDisplayDate,
  formatUpdatedLabel,
  getPublishedPosts,
  getSiteStats,
} from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Peptide Guides — Plain-English Reference Explainers",
  description:
    "Evergreen plain-English guides covering peptide reconstitution maths, syringe markings, compounding pathways (503A vs 503B), and reading clinical evidence.",
  alternates: {
    canonical: absoluteUrl("/guides"),
  },
};

export default async function GuidesIndexPage() {
  const [guides, stats] = await Promise.all([
    getPublishedPosts("guide"),
    getSiteStats(),
  ]);

  const updatedLabel = formatUpdatedLabel(stats.latestUpdatedAt);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Guides" },
      ]}
      eyebrow="Evergreen explainers"
      title="Peptide guides"
      subtitle="Clear, primary-source explainers on dosing arithmetic, compounding pathways, safety checks, and reading peptide trials without sales copy."
      headerMeta={
        <>
          <span
            data-testid="guides-total-count"
            className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums"
          >
            {guides.length} {guides.length === 1 ? "guide" : "guides"}
          </span>
          {updatedLabel ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
              {updatedLabel}
            </span>
          ) : null}
        </>
      }
      currentPath="/guides"
    >
      {guides.length > 0 ? (
        <div
          className="grid grid-cols-1 gap-5 md:grid-cols-2"
          data-testid="guides-grid"
        >
          {guides.map((guide) => {
            const publishedLabel = formatDisplayDate(guide.publishedAt);
            const updatedDate = formatDisplayDate(guide.updatedAt);

            return (
              <article key={guide.id} className="h-full">
                <Link
                  href={`/guides/${guide.slug}`}
                  className="group card-interactive flex h-full flex-col justify-between p-5 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[12px] text-eyebrow">
                      <span className="inline-flex items-center gap-1 uppercase tracking-[0.08em] text-primary">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        Guide
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {guide.readingTimeMinutes} min read
                      </span>
                      {publishedLabel ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <time dateTime={guide.publishedAt?.slice(0, 10)}>
                            {publishedLabel}
                          </time>
                        </>
                      ) : updatedDate ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <time dateTime={guide.updatedAt.slice(0, 10)}>
                            Updated {updatedDate}
                          </time>
                        </>
                      ) : null}
                    </div>

                    <h2 className="mt-3 font-serif text-[24px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                      {guide.title}
                    </h2>

                    <p className="mt-2.5 text-[15px] leading-[1.58] text-body">
                      {guide.dek}
                    </p>
                  </div>

                  <span className="mt-5 inline-flex items-center gap-1.5 border-t border-border-subtle pt-3 text-[13.5px] font-medium text-primary">
                    Read guide
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card-surface p-6 text-[15px] text-body">
          No guides are published yet. Explore the{" "}
          <Link
            href="/peptides"
            className="font-medium text-primary underline underline-offset-3"
          >
            peptide index
          </Link>{" "}
          or{" "}
          <Link
            href="/glossary"
            className="font-medium text-primary underline underline-offset-3"
          >
            glossary
          </Link>{" "}
          in the meantime.
        </div>
      )}

      <section
        aria-label="Related reference sections"
        className="card-surface p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1 max-w-xl">
          <p className="eyebrow">Looking for regulatory updates or maths?</p>
          <p className="text-[15px] leading-[1.58] text-ink-2">
            Dated regulatory notices and trial briefs live on our news feed;
            browser-only unit conversions live under Tools.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link href="/news" className="btn btn-light btn-sm">
            <Newspaper className="h-4 w-4" aria-hidden="true" />
            Updates &amp; news
          </Link>
          <Link href="/tools" className="btn btn-dark btn-sm">
            <Calculator className="h-4 w-4" aria-hidden="true" />
            Open tools
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
