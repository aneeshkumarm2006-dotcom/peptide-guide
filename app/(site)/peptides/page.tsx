import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/site/breadcrumb";
import { CatalogBrowser } from "@/components/site/catalog-browser";
import { PageDisclaimer } from "@/components/site/page-shell";
import {
  formatUpdatedLabel,
  getCatalogData,
  getSiteStats,
} from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "All Peptides",
  description:
    "Browse every peptide profile with its A–D evidence grade and legal status. Filter by category, status, evidence grade or compound class.",
  alternates: {
    canonical: absoluteUrl("/peptides"),
  },
};

export default async function PeptidesIndexPage() {
  const [{ items, categories }, stats] = await Promise.all([
    getCatalogData(),
    getSiteStats(),
  ]);

  const updatedLabel = formatUpdatedLabel(
    stats.latestRegulatoryCheckedDate ?? stats.latestUpdatedAt,
  );

  const heroStats = [
    { value: stats.totalPeptides, label: "peptide profiles", tone: "text-primary" },
    {
      value: stats.legalStatusCounts.approved,
      label: "approved medicines",
      tone: "text-status-approved-fg",
    },
    { value: categories.length, label: "categories", tone: "text-teal-text" },
    {
      value: stats.evidenceGradeCounts.A,
      label: "with grade A evidence",
      tone: "text-grade-a-fg",
    },
  ];

  return (
    <article className="py-8 sm:py-12">
      <div className="wrap">
        <Breadcrumb
          items={[{ label: "Home", href: "/" }, { label: "Peptides" }]}
        />

        {/* Hero panel */}
        <header className="mt-5 overflow-hidden rounded-[24px] border border-border bg-card">
          <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12 lg:p-11">
            <div>
              <p className="inline-flex items-center rounded-full border border-teal-text/25 bg-teal-tint px-3 py-1 font-mono text-[11.5px] font-medium uppercase tracking-[0.14em] text-teal-text">
                Peptide index
              </p>
              <h1 className="heading-page mt-5">
                Every peptide, <span className="text-primary">graded</span>
              </h1>
              <p className="lede mt-4 max-w-[60ch]">
                Each profile shows an evidence grade and a legal status taken
                from the regulator&rsquo;s own record.
              </p>
            </div>
            <Link
              href="/categories"
              className="btn btn-light btn-sm self-start lg:self-end"
            >
              Browse by category
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <ul aria-label="At a glance" className="grid grid-cols-2 border-t border-border bg-paper-2 sm:grid-cols-4">
            {heroStats.map((stat, index) => (
              <li
                key={stat.label}
                className={
                  "px-6 py-4 sm:px-9 lg:px-11 " +
                  (index % 2 === 1 ? "border-l border-border " : "") +
                  (index >= 2 ? "border-t border-border sm:border-t-0 " : "") +
                  (index === 2 ? "sm:border-l" : "")
                }
              >
                <p className="flex items-baseline gap-2">
                  <span
                    className={`font-mono text-[26px] font-medium tabular-nums leading-none ${stat.tone}`}
                  >
                    {stat.value}
                  </span>
                  <span className="text-[13.5px] leading-tight text-ink-2">
                    {stat.label}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </header>

        {updatedLabel ? (
          <p className="mt-3 font-mono text-[12px] text-eyebrow">{updatedLabel}</p>
        ) : null}

        <div className="mt-8">
          <CatalogBrowser
            items={items}
            categories={categories}
            label="Peptide profiles"
          />
        </div>

        <PageDisclaimer reportHref={`/contact?type=error&page=${encodeURIComponent("/peptides")}`} />
      </div>
    </article>
  );
}
