import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Calculator, Compass } from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import {
  formatUpdatedLabel,
  getPublishedComparisons,
  getSiteStats,
} from "@/lib/data/index";
import { COMPARISON_MIN_WORDS } from "@/lib/schemas/index";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Peptide Comparisons — Side-by-Side Analysis",
  description:
    "Head-to-head peptide comparisons with a direct answer up front, side-by-side clinical data, legal status, and cited human trials.",
  alternates: {
    canonical: absoluteUrl("/compare"),
  },
};

export default async function CompareIndexPage() {
  const [comparisons, stats] = await Promise.all([
    getPublishedComparisons(),
    getSiteStats(),
  ]);

  const updatedLabel = formatUpdatedLabel(stats.latestUpdatedAt);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Compare" },
      ]}
      eyebrow="Side-by-side analysis"
      title="Peptide comparisons"
      subtitle="Head-to-head breakdowns of commonly compared compounds. Every published comparison opens with a direct answer, includes a structured comparison table, and meets our written-analysis minimum."
      headerMeta={
        <>
          <span
            data-testid="comparisons-total-count"
            className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums"
          >
            {comparisons.length}{" "}
            {comparisons.length === 1 ? "comparison" : "comparisons"}
          </span>
          <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow tabular-nums">
            {COMPARISON_MIN_WORDS}+ word prose bar
          </span>
          {updatedLabel ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
              {updatedLabel}
            </span>
          ) : null}
        </>
      }
      currentPath="/compare"
    >
      {comparisons.length > 0 ? (
        <section aria-label="Published peptide comparisons" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {comparisons.map((item) => (
              <Link
                key={item.id}
                href={`/compare/${item.slug}`}
                data-comparison-card={item.slug}
                className="group card-interactive flex flex-col justify-between p-5 sm:p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <LegalStatusBadge
                      status={item.peptideA.legalStatus}
                      size="sm"
                    />
                    <span className="font-mono text-[11.5px] text-eyebrow">
                      vs
                    </span>
                    <LegalStatusBadge
                      status={item.peptideB.legalStatus}
                      size="sm"
                    />
                  </div>

                  <h2 className="mt-3 font-serif text-[23px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                    {item.title}
                  </h2>

                  <p className="mt-2 text-[14.5px] leading-[1.58] text-body">
                    {item.verdictSummary}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-border-subtle pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <EvidenceGradeBadge
                      grade={item.peptideA.evidenceGrade}
                      size="sm"
                    />
                    <span className="font-mono text-[11px] text-eyebrow">
                      {item.peptideA.name} · {item.peptideB.name}
                    </span>
                    <EvidenceGradeBadge
                      grade={item.peptideB.evidenceGrade}
                      size="sm"
                    />
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-primary">
                    Read comparison
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <div className="card-surface p-6 space-y-3 text-[15px] text-body">
          <p className="font-medium text-ink">
            No side-by-side comparisons are published yet.
          </p>
          <p className="prose-measure">
            We only publish comparisons that pass our {COMPARISON_MIN_WORDS}-word
            editorial analysis bar with verified citations. Explore individual
            profiles in the{" "}
            <Link
              href="/peptides"
              className="font-medium text-primary underline underline-offset-3"
            >
              peptide index
            </Link>{" "}
            meanwhile.
          </p>
        </div>
      )}

      <section
        aria-label="Explore related hubs"
        className="card-surface p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1 max-w-xl">
          <p className="eyebrow">No thin auto-generated tables</p>
          <p className="text-[15px] leading-[1.58] text-ink-2">
            Comparisons stay in draft until written analysis reaches{" "}
            {COMPARISON_MIN_WORDS} words backed by primary trials or regulatory
            records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link href="/categories" className="btn btn-light btn-sm">
            <Compass className="h-4 w-4" aria-hidden="true" />
            Browse by category
          </Link>
          <Link
            href="/tools/reconstitution-calculator"
            className="btn btn-dark btn-sm"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            Peptide calculator
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
