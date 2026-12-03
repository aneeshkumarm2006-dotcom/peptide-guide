import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpenCheck, Landmark, Layers, Scale } from "lucide-react";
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

const TRUST_POINTS = [
  {
    Icon: BookOpenCheck,
    title: "Graded A to D",
    text: "By the strength of human trial data",
  },
  {
    Icon: Landmark,
    title: "Status from the record",
    text: "Linked to the regulator's own page",
  },
  {
    Icon: Layers,
    title: "Cited studies",
    text: "PubMed or DOI link for each claim",
  },
  {
    Icon: Scale,
    title: "No sellers",
    text: "No shop links or affiliate codes",
  },
] as const;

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
                Each profile gives an evidence grade, a legal status taken from
                the regulator&rsquo;s own record, the route used in studies and
                the trials behind it. Filter the list by category, status or
                grade.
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

        {/* What every profile carries */}
        <ul
          aria-label="What every profile includes"
          className="mt-4 hidden rounded-2xl border border-border bg-card sm:grid sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-border"
        >
          {TRUST_POINTS.map(({ Icon, title, text }, index) => (
            <li
              key={title}
              className={
                "flex items-start gap-3 px-5 py-4 " +
                (index >= 2 ? "sm:border-t sm:border-border lg:border-t-0" : "") +
                (index % 2 === 1 ? " sm:border-l sm:border-border" : "")
              }
            >
              <Icon
                className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <p className="text-[14px] font-semibold leading-snug text-ink">
                  {title}
                </p>
                <p className="mt-0.5 text-[13px] leading-snug text-eyebrow">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ul>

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
