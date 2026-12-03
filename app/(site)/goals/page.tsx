import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Scale, ShieldCheck } from "lucide-react";
import { PageShell } from "@/components/site/page-shell";
import {
  formatUpdatedLabel,
  getPublishedGoals,
  getSiteStats,
} from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Peptide Goals — Browse by Research Goal",
  description:
    "Browse peptide goal hubs comparing compounds by A–D evidence grade, primary-source legal status, route, and cost context, with approved medicines listed first.",
  alternates: {
    canonical: absoluteUrl("/goals"),
  },
};

export default async function GoalsIndexPage() {
  const [goals, stats] = await Promise.all([
    getPublishedGoals(),
    getSiteStats(),
  ]);

  const updatedLabel = formatUpdatedLabel(stats.latestUpdatedAt);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Goals" },
      ]}
      eyebrow="Browse by goal"
      title="Peptide goals"
      subtitle="Compare compounds studied for specific health and research goals. Every goal hub lists approved prescription medicines before compoundable or experimental substances."
      headerMeta={
        <>
          <span
            data-testid="goals-total-count"
            className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums"
          >
            {goals.length} {goals.length === 1 ? "goal hub" : "goal hubs"}
          </span>
          <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow tabular-nums">
            {stats.totalPeptides}{" "}
            {stats.totalPeptides === 1 ? "compound" : "compounds"} catalogued
          </span>
          <span className="inline-flex items-center rounded-full border border-status-approved-border bg-status-approved-bg px-3 py-1 font-mono text-[12px] text-status-approved-fg tabular-nums">
            {stats.legalStatusCounts.approved} approved
          </span>
          {updatedLabel ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
              {updatedLabel}
            </span>
          ) : null}
        </>
      }
      currentPath="/goals"
    >
      {goals.length > 0 ? (
        <section aria-label="Published goal hubs" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {goals.map((goal) => {
              const count =
                stats.peptideCountsByGoal[goal.slug] ?? goal.peptideCount;
              return (
                <Link
                  key={goal.id}
                  href={`/goals/${goal.slug}`}
                  data-goal-card={goal.slug}
                  className="group card-interactive flex flex-col justify-between p-5 sm:p-6"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-serif text-[23px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                        {goal.name}
                      </h2>
                      <span
                        data-goal-count={goal.slug}
                        className="shrink-0 rounded-full border border-border bg-paper-2 px-2.5 py-0.5 font-mono text-[12px] text-eyebrow tabular-nums"
                      >
                        {count} {count === 1 ? "compound" : "compounds"}
                      </span>
                    </div>
                    <p className="mt-2.5 text-[14.5px] leading-[1.58] text-body">
                      {goal.intro}
                    </p>
                  </div>

                  <span className="mt-5 inline-flex items-center gap-1.5 border-t border-border-subtle pt-3 text-[13.5px] font-medium text-primary">
                    Explore {goal.name.toLowerCase()}
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="card-surface p-6 text-[15px] text-body">
          No goal hubs are published yet. Browse the{" "}
          <Link
            href="/peptides"
            className="font-medium text-primary underline underline-offset-3"
          >
            A–Z peptide index
          </Link>{" "}
          in the meantime.
        </div>
      )}

      <section
        aria-label="Related sections"
        className="card-surface p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1 max-w-xl">
          <p className="eyebrow">Evidence-first ordering</p>
          <p className="text-[15px] leading-[1.58] text-ink-2">
            Every goal table puts approved medicines ahead of compoundable or
            experimental entries so human trial strength is clear at a glance.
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
