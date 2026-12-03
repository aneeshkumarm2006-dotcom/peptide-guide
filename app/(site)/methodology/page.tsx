import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import {
  EVIDENCE_GRADES,
  EvidenceGradeBadge,
  type EvidenceGrade,
} from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { SitePageView } from "@/components/site/site-page-view";
import { getSitePageBySlug, getSiteStats } from "@/lib/data/index";
import { LEGAL_STATUSES } from "@/lib/schemas/index";
import { absoluteUrl } from "@/lib/site";

const ORDERED_GRADES: readonly EvidenceGrade[] = ["A", "B", "C", "D"];

export async function generateMetadata(): Promise<Metadata> {
  const page = await getSitePageBySlug("methodology");
  return {
    title: page?.title ?? "Methodology — Evidence Grades & Legal Checks",
    description:
      page?.metaDescription ??
      "How My Peptide Guide assigns A–D evidence grades, verifies legal status from primary notices, gathers neutral price ranges, and schedules re-reviews.",
    alternates: {
      canonical: absoluteUrl("/methodology"),
    },
  };
}

export default async function MethodologyPage() {
  const [page, stats] = await Promise.all([
    getSitePageBySlug("methodology"),
    getSiteStats(),
  ]);

  if (!page) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      currentPath="/methodology"
      extraTocItems={[{ id: "rubric-at-a-glance", label: "Rubric at a glance" }]}
      beforeBody={
        <section
          id="rubric-at-a-glance"
          aria-labelledby="rubric-glance-heading"
          className="scroll-mt-24 space-y-5"
        >
          <div className="card-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="rubric-glance-heading" className="heading-sub">
                Four-tier evidence rubric (A–D)
              </h2>
              <span className="font-mono text-[12px] text-eyebrow tabular-nums">
                {stats.totalPeptides} published{" "}
                {stats.totalPeptides === 1 ? "compound" : "compounds"} graded
              </span>
            </div>

            <ol
              aria-label="Evidence grades A through D"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {ORDERED_GRADES.map((grade) => {
                const meta = EVIDENCE_GRADES[grade];
                const count = stats.evidenceGradeCounts[grade];
                return (
                  <li
                    key={grade}
                    className="rounded-2xl border border-border-subtle bg-paper-2 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <EvidenceGradeBadge grade={grade} showLabel size="sm" />
                      <span className="font-mono text-[12px] text-eyebrow tabular-nums">
                        {count} {count === 1 ? "compound" : "compounds"}
                      </span>
                    </div>
                    <p className="font-medium text-[15px] text-ink">
                      {meta.rungTitle}
                    </p>
                    <p className="text-[13.5px] leading-[1.55] text-body">
                      {meta.description}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-[20px] font-normal text-ink">
                Legal-status breakdown in the tracker
              </h3>
              <Link
                href="/tools/legal-status"
                className="inline-flex items-center gap-1 text-[13.5px] font-medium text-primary hover:underline"
              >
                Open legal-status tracker
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {LEGAL_STATUSES.map((status) => (
                <div
                  key={status}
                  className="rounded-xl border border-border-subtle bg-paper-2 p-3.5 space-y-2"
                >
                  <LegalStatusBadge status={status} size="sm" />
                  <p className="font-mono text-[24px] font-medium leading-none text-ink tabular-nums">
                    {stats.legalStatusCounts[status]}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      }
      afterBody={
        <div className="flex flex-wrap gap-3">
          <Link href="/editorial-policy" className="btn btn-dark btn-sm">
            Read our editorial policy
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/tools/legal-status" className="btn btn-light btn-sm">
            Browse legal-status tracker
          </Link>
          <Link href="/peptides" className="btn btn-light btn-sm">
            Browse A–Z peptide index
          </Link>
        </div>
      }
    />
  );
}
