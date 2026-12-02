import type { Metadata } from "next";
import { PageShell } from "@/components/site/page-shell";
import { PeptideIndexClient } from "@/components/site/peptide-index-client";
import {
  formatUpdatedLabel,
  getPublishedPeptides,
  getSiteStats,
} from "@/lib/data/index";
import { extractPeptideCategories } from "@/lib/peptides/filters";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Peptide Index (A–Z)",
  description:
    "Browse peptides and related compounds alphabetically, filtered by category, A–D evidence grade, and primary-source legal status.",
  alternates: {
    canonical: absoluteUrl("/peptides"),
  },
};

export default async function PeptidesIndexPage() {
  const [peptides, stats] = await Promise.all([
    getPublishedPeptides(),
    getSiteStats(),
  ]);

  const categories = extractPeptideCategories(peptides);
  const updatedLabel = formatUpdatedLabel(stats.latestUpdatedAt);
  const nonPeptideCount = peptides.filter((p) => !p.isPeptide).length;

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Peptides" },
      ]}
      eyebrow="A–Z reference"
      title="Peptide index"
      subtitle="Published profiles sorted alphabetically, with A–D evidence grades, primary-source legal status, and clear flags for non-peptide compounds."
      headerMeta={
        <>
          <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums">
            {stats.totalPeptides}{" "}
            {stats.totalPeptides === 1 ? "compound" : "compounds"}
          </span>
          <span className="inline-flex items-center rounded-full border border-status-approved-border bg-status-approved-bg px-3 py-1 font-mono text-[12px] text-status-approved-fg tabular-nums">
            {stats.legalStatusCounts.approved} approved
          </span>
          {nonPeptideCount > 0 ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow tabular-nums">
              {nonPeptideCount} flagged &ldquo;Not a peptide&rdquo;
            </span>
          ) : null}
          {updatedLabel ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
              {updatedLabel}
            </span>
          ) : null}
        </>
      }
      currentPath="/peptides"
    >
      <PeptideIndexClient peptides={peptides} categories={categories} />
    </PageShell>
  );
}
