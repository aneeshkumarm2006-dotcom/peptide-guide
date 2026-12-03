import type { Metadata } from "next";
import Link from "next/link";
import { Scale, ShieldCheck } from "lucide-react";
import { AllPeptidesCard, CategoryCard } from "@/components/site/category-card";
import { PageShell } from "@/components/site/page-shell";
import {
  formatUpdatedLabel,
  getCatalogData,
  getPublishedGoals,
  getSiteStats,
} from "@/lib/data/index";
import { sortCatalog } from "@/lib/peptides/catalog";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Peptide Categories",
  description:
    "Browse peptides by category, from weight loss to sleep. Each category lists approved medicines first, with A–D evidence grades and legal status for every compound.",
  alternates: {
    canonical: absoluteUrl("/categories"),
  },
};

export default async function GoalsIndexPage() {
  const [goals, { items }, stats] = await Promise.all([
    getPublishedGoals(),
    getCatalogData(),
    getSiteStats(),
  ]);

  const updatedLabel = formatUpdatedLabel(stats.latestUpdatedAt);
  const ordered = sortCatalog(items, "approved-first");
  const allRefs = ordered.map((p) => ({ name: p.name, legalStatus: p.legalStatus }));

  return (
    <PageShell
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "Categories" }]}
      eyebrow="Browse by category"
      title="Peptide categories"
      subtitle="Pick the area you are reading about. Each category lists approved prescription medicines first, then compoundable, research-only and restricted compounds, with the evidence grade on every one."
      headerMeta={
        <>
          <span
            data-testid="goals-total-count"
            className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums"
          >
            {goals.length} {goals.length === 1 ? "category" : "categories"}
          </span>
          <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow tabular-nums">
            {stats.totalPeptides}{" "}
            {stats.totalPeptides === 1 ? "peptide" : "peptides"} profiled
          </span>
          {updatedLabel ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
              {updatedLabel}
            </span>
          ) : null}
        </>
      }
      currentPath="/categories"
    >
      {goals.length > 0 ? (
        <section aria-label="Peptide categories">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
            <AllPeptidesCard peptides={allRefs} categoryCount={goals.length} />
            {goals.map((goal) => {
              const members = ordered
                .filter((item) => item.categories.some((c) => c.slug === goal.slug))
                .map((p) => ({ name: p.name, legalStatus: p.legalStatus }));
              return (
                <CategoryCard
                  key={goal.id}
                  name={goal.name}
                  slug={goal.slug}
                  intro={goal.intro}
                  peptides={members}
                />
              );
            })}
          </div>
        </section>
      ) : (
        <div className="card-surface p-6 text-[15px] text-body">
          No categories are published yet. Browse{" "}
          <Link
            href="/peptides"
            className="font-medium text-primary underline underline-offset-3"
          >
            all peptides
          </Link>{" "}
          in the meantime.
        </div>
      )}

      <section
        aria-label="Related sections"
        className="card-surface p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1 max-w-xl">
          <p className="eyebrow">Approved medicines first</p>
          <p className="text-[15px] leading-[1.58] text-ink-2">
            Inside every category, approved medicines come ahead of
            compoundable and experimental compounds, so the strength of the
            human evidence is clear before you read further.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link href="/compare" className="btn btn-light btn-sm">
            <Scale className="h-4 w-4" aria-hidden="true" />
            Compare pairs
          </Link>
          <Link href="/tools/legal-status" className="btn btn-dark btn-sm">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Legal-status tracker
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
