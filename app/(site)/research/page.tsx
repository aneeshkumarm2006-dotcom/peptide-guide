import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageShell } from "@/components/site/page-shell";
import { getResearchSummaries } from "@/lib/data/research";
import { researchHref, studyTypeLabel } from "@/lib/research/research-helpers";

export const metadata: Metadata = {
  title: "Research Summaries",
  description:
    "Plain-English write-ups of landmark peptide trials: who was studied, what was measured, what the results show and what they leave out.",
};

export default async function ResearchIndexPage() {
  const summaries = await getResearchSummaries();

  return (
    <PageShell
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "Research" }]}
      eyebrow="Primary studies, explained"
      title="Research summaries"
      subtitle="Each summary takes one published study and explains who was in it, what was measured, what came out and what it cannot tell you. The numbers come from the paper, not from us."
      currentPath="/research"
    >
      {summaries.length > 0 ? (
        <section aria-label="Research summaries" className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {summaries.map((item) => (
            <Link
              key={item.slug}
              href={researchHref(item.slug)}
              prefetch={false}
              className="card-interactive group flex flex-col justify-between p-6"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="eyebrow text-primary">
                    {item.shortName ?? studyTypeLabel(item.type)}
                  </p>
                  <span className="font-mono text-[12px] text-eyebrow tabular-nums">
                    {item.year}
                  </span>
                </div>
                <h2 className="mt-3 font-serif text-[24px] font-normal leading-[1.2] tracking-[-0.02em] text-ink group-hover:text-primary">
                  {item.headline}
                </h2>
              </div>
              <div className="mt-5 space-y-3 border-t border-border-subtle pt-4">
                <p className="font-mono text-[12px] text-eyebrow">
                  {studyTypeLabel(item.type)} · {item.sampleSize} participants
                  {item.journal ? ` · ${item.journal}` : ""}
                </p>
                <span className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-primary">
                  <span>Read the summary</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          ))}
        </section>
      ) : (
        <div className="card-surface p-5 text-[14.5px] text-eyebrow">
          No research summaries are published yet.
        </div>
      )}

      <section aria-labelledby="research-method-heading" className="card-surface p-5 sm:p-6">
        <div className="prose-measure space-y-2">
          <h2
            id="research-method-heading"
            className="font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-ink"
          >
            How these are written
          </h2>
          <p className="text-[15px] leading-[1.62] text-body">
            A summary reports what a study measured and quotes its numbers. It
            does not recommend a treatment, and one trial never settles a
            question. Every figure traces to the linked paper, and the page
            says when a result applies only to the people who were enrolled.
          </p>
        </div>
      </section>
    </PageShell>
  );
}
