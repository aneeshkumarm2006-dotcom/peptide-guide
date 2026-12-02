import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, Scale } from "lucide-react";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import {
  LegalStatusBadge,
  type LegalStatus,
} from "@/components/site/legal-status-badge";
import {
  LegalTrackerTable,
  type LegalTrackerRow,
} from "@/components/site/legal-tracker-table";
import { PageShell } from "@/components/site/page-shell";
import { ToolCrossLinks } from "@/components/tools/tool-cross-links";
import {
  formatCheckedLabel,
  formatDisplayDate,
  getPublishedRegulatoryEntries,
  getRegulatoryChangeLog,
} from "@/lib/data/index";
import { LEGAL_STATUSES } from "@/lib/schemas/index";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Peptide Legal-Status Tracker",
  description:
    "Filterable table of peptide regulatory status, compounding eligibility, prescription rules, WADA status, and dated status changes traced to primary sources.",
};

const STATUS_DESCRIPTIONS: Readonly<Record<LegalStatus, string>> = {
  approved: "Marketing approval granted for at least one medical indication.",
  compoundable:
    "Eligible for patient-specific prescription compounding under statutory rules.",
  "research-only":
    "Not approved for human use; sold outside regulated clinical supply chains.",
  restricted:
    "Flagged for compounding safety risks or subject to active restriction notices.",
};

const FIELD_LABELS: Readonly<Record<string, string>> = {
  legalStatus: "Legal status",
  fdaStatus: "Regulatory status",
  compounding503A: "Patient-specific compounding (503A)",
  compounding503B: "Outsourcing facility compounding (503B)",
  compoundingSummary: "Compounding summary",
  checkedDate: "Verification check",
  wadaStatus: "WADA status",
  rxRequired: "Prescription requirement",
};

export default async function LegalStatusTrackerPage() {
  const [entries, changeLog] = await Promise.all([
    getPublishedRegulatoryEntries(),
    getRegulatoryChangeLog(50),
  ]);

  // Compute summary counts strictly from the rendered database entries
  const counts: Record<LegalStatus, number> = {
    approved: 0,
    compoundable: 0,
    "research-only": 0,
    restricted: 0,
  };
  let latestCheckedIso: string | null = null;

  for (const entry of entries) {
    counts[entry.legalStatus] += 1;
    if (
      !latestCheckedIso ||
      new Date(entry.checkedDate).getTime() >
        new Date(latestCheckedIso).getTime()
    ) {
      latestCheckedIso = entry.checkedDate;
    }
  }

  const latestCheckedLabel = formatCheckedLabel(latestCheckedIso);

  const tableRows: LegalTrackerRow[] = entries.map((entry) => ({
    slug: entry.peptideSlug,
    name: entry.peptideName,
    legalStatus: entry.legalStatus,
    evidenceGrade: entry.evidenceGrade,
    approvedBrands:
      entry.approvedBrands.length > 0
        ? entry.approvedBrands.join(", ")
        : "None",
    compoundingSummary: entry.compoundingSummary,
    prescriptionRequired: entry.rxRequired ? "Yes" : "No",
    wadaStatus: entry.wadaStatus,
    lastChecked: formatDisplayDate(entry.checkedDate) ?? entry.checkedDate,
    sourceUrl: entry.sourceUrl,
    sourceTitle: entry.sourceTitle,
  }));

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Legal-status tracker" },
      ]}
      eyebrow="Know the rules · Regulatory tracker"
      title="Peptide legal-status tracker"
      subtitle="Primary-source overview of approval status, compounding eligibility, prescription requirements, and anti-doping rules for every tracked compound."
      headerMeta={
        <>
          <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums">
            {entries.length}{" "}
            {entries.length === 1 ? "tracked compound" : "tracked compounds"}
          </span>
          {latestCheckedLabel ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
              {latestCheckedLabel}
            </span>
          ) : null}
        </>
      }
      currentPath="/tools/legal-status"
    >
      {/* Computed summary counts (D7 labels) */}
      <section aria-label="Status summary counts">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {LEGAL_STATUSES.map((status) => (
            <div
              key={status}
              data-status-count={status}
              className="card-surface flex flex-col justify-between gap-2 p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <LegalStatusBadge status={status} size="sm" />
              </div>
              <div className="pt-1">
                <p className="font-mono text-[32px] font-medium leading-none text-ink tabular-nums">
                  {counts[status]}
                </p>
                <p className="mt-1.5 text-[13px] leading-[1.45] text-eyebrow">
                  {STATUS_DESCRIPTIONS[status]}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filterable TanStack table */}
      <section aria-labelledby="tracker-table-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="eyebrow">Filter and sort</p>
            <h2 id="tracker-table-heading" className="heading-section mt-1.5">
              Status by compound
            </h2>
          </div>
          <p className="text-[13.5px] text-eyebrow">
            Approved medicines are listed first. Scroll sideways on narrow
            screens.
          </p>
        </div>

        <LegalTrackerTable
          entries={tableRows}
          caption="Peptide legal-status tracker"
        />
      </section>

      {/* Dated change log (newest first, with primary source links) */}
      <section aria-labelledby="changelog-heading" className="space-y-4">
        <div>
          <p className="eyebrow">Audit trail</p>
          <h2 id="changelog-heading" className="heading-section mt-1.5">
            Regulatory change log
          </h2>
          <p className="sub mt-2 prose-measure">
            Every verified update is recorded newest first with a direct link to
            the primary notice or registry entry.
          </p>
        </div>

        {changeLog.length > 0 ? (
          <div className="card-surface divide-y divide-border-subtle">
            {changeLog.map((item, idx) => (
              <article
                key={`${item.peptideSlug}-${item.date}-${item.field}-${idx}`}
                className="flex flex-col gap-2.5 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:p-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <time
                      dateTime={item.date.slice(0, 10)}
                      className="font-mono text-[12.5px] font-medium text-ink tabular-nums"
                    >
                      {formatDisplayDate(item.date) ?? item.date.slice(0, 10)}
                    </time>
                    <span className="text-border" aria-hidden="true">
                      ·
                    </span>
                    <Link
                      href={`/peptides/${item.peptideSlug}`}
                      prefetch={false}
                      className="font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                    >
                      {item.peptideName}
                    </Link>
                    <span className="rounded-md border border-border-subtle bg-paper-2 px-2 py-0.5 font-mono text-[11.5px] text-eyebrow">
                      {FIELD_LABELS[item.field] ?? item.field}
                    </span>
                  </div>

                  <p className="text-[14.5px] leading-[1.55] text-ink-2">
                    <span className="text-eyebrow">{item.from}</span>
                    <span className="mx-2 font-mono text-primary" aria-hidden="true">
                      →
                    </span>
                    <span className="font-medium text-ink">{item.to}</span>
                  </p>

                  {item.summary ? (
                    <p className="text-[14px] leading-[1.58] text-body prose-measure">
                      {item.summary}
                    </p>
                  ) : null}
                </div>

                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-border bg-paper-2 px-3 py-1.5 text-[13px] font-medium text-primary transition-colors hover:border-primary/40 hover:text-primary-hover"
                >
                  <span>Primary source</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        ) : (
          <div className="card-surface p-5 text-[14.5px] text-eyebrow">
            No regulatory status changes have been logged yet.
          </div>
        )}
      </section>

      {/* Explainers (PRD §7 + D7 + D9, country-agnostic) */}
      <section aria-labelledby="explainers-heading" className="space-y-5">
        <div>
          <p className="eyebrow">How to read this table</p>
          <h2 id="explainers-heading" className="heading-section mt-1.5">
            Key regulatory terms explained
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="card-surface p-5 sm:p-6 space-y-2.5">
            <p className="eyebrow text-primary">Compounding pathways</p>
            <h3 className="heading-sub">What 503A vs 503B means</h3>
            <p className="text-[15px] leading-[1.62] text-body">
              Section 503A covers licensed pharmacies compounding a preparation
              for one named patient on an individual prescription. Section 503B
              covers registered outsourcing facilities that make larger batches
              for clinics and hospitals under stricter manufacturing standards.
            </p>
            <p className="text-[15px] leading-[1.62] text-body">
              Neither pathway equals drug approval. Compounded medicines are not
              evaluated before dispensing for safety, effectiveness, or batch
              consistency in the way approved commercial products are.
            </p>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-2.5">
            <p className="eyebrow text-status-research-fg">
              Spotting unsafe products
            </p>
            <h3 className="heading-sub">
              What &ldquo;Research use only&rdquo; means
            </h3>
            <p className="text-[15px] leading-[1.62] text-body">
              A &ldquo;Research use only&rdquo; label marks a chemical reagent
              intended for laboratory work, not human use. Vials sold under that
              label bypass pharmaceutical inspection for sterility, endotoxins,
              identity, and fill weight.
            </p>
            <p className="text-[15px] leading-[1.62] text-body">
              Independent testing of unregulated vials has repeatedly found
              under-filled bottles, wrong peptide sequences, and bacterial
              contaminants. A printed purity sheet from an unaccredited source
              does not equal regulatory review.
            </p>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-2.5">
            <p className="eyebrow text-primary">Reading updates</p>
            <h3 className="heading-sub">What status changes mean</h3>
            <p className="text-[15px] leading-[1.62] text-body">
              A compound moves between categories when regulators approve a new
              product, declare or end a drug shortage, add a substance to a
              safety-risk list, or publish an interim enforcement policy.
            </p>
            <p className="text-[15px] leading-[1.62] text-body">
              Draft or interim enforcement-discretion notices are conditional
              and non-binding: they do not grant marketing approval and can be
              withdrawn if safety or quality problems emerge. Always read the
              linked primary notice for exact conditions.
            </p>
          </div>
        </div>
      </section>

      {/* Prominent Not legal advice notice */}
      <section aria-label="Not legal advice notice">
        <KeyTakeaways
          variant="caution"
          eyebrow="Not legal advice"
          title="Educational regulatory reference only"
          className={cn("border-status-research-border")}
        >
          <p className="flex items-start gap-2.5">
            <Scale
              className="mt-0.5 h-4 w-4 shrink-0 text-status-research-fg"
              aria-hidden="true"
            />
            <span>
              This tracker summarises published primary regulatory records for
              educational reference. It is not legal or medical advice. Rules
              depend on where you live, how a product is dispensed, and whether
              an updated notice has been issued since our last check. Confirm
              current requirements with a licensed pharmacist, clinician, or
              qualified legal adviser.
            </span>
          </p>
        </KeyTakeaways>
      </section>

      <ToolCrossLinks current="legal-status" />
    </PageShell>
  );
}
