import Link from "next/link";
import { ArrowRight, CheckCircle2, Flag } from "lucide-react";
import { formatDisplayDate, type CorrectionDTO } from "@/lib/data/index";

export interface CorrectionsLogProps {
  corrections: readonly CorrectionDTO[];
}

/**
 * Renders the public corrections ledger from the `corrections` collection,
 * with an honest empty state when no corrections have been logged yet.
 */
export function CorrectionsLog({ corrections }: CorrectionsLogProps) {
  if (corrections.length === 0) {
    return (
      <div
        data-testid="corrections-empty-state"
        className="card-surface p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-status-approved-border bg-status-approved-bg text-status-approved-fg">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2 max-w-[64ch]">
            <h2 className="font-serif text-[24px] font-normal leading-[1.2] text-ink">
              No published corrections yet
            </h2>
            <p className="text-[15.5px] leading-[1.65] text-body">
              No factual, citation, or regulatory corrections have been logged
              since launch. Whenever a verified error is fixed, we record the
              date, affected page, and a plain description of what changed here
              within 7 days.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/contact?type=error" className="btn btn-dark btn-sm">
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Report an error
          </Link>
          <Link href="/editorial-policy" className="btn btn-light btn-sm">
            Read our corrections policy
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="corrections-list" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[12.5px] text-eyebrow tabular-nums">
          {corrections.length}{" "}
          {corrections.length === 1 ? "logged correction" : "logged corrections"}
        </p>
        <Link
          href="/contact?type=error"
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-primary hover:underline"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          Report another error
        </Link>
      </div>

      <ol className="space-y-3">
        {corrections.map((entry) => {
          const formattedDate = formatDisplayDate(entry.date) ?? entry.date.slice(0, 10);
          return (
            <li
              key={entry.id}
              data-correction-slug={entry.slug}
              className="card-surface p-5 sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={entry.page}
                      className="font-serif text-[20px] leading-[1.2] text-ink transition-colors hover:text-primary hover:underline"
                    >
                      {entry.pageTitle || entry.page}
                    </Link>
                    <span className="rounded-full border border-border bg-paper-2 px-2.5 py-0.5 font-mono text-[11.5px] text-eyebrow">
                      {entry.page}
                    </span>
                  </div>
                  <p className="prose-measure text-[15px] leading-[1.6] text-body">
                    {entry.summary}
                  </p>
                </div>

                <time
                  dateTime={entry.date.slice(0, 10)}
                  className="shrink-0 font-mono text-[12px] text-eyebrow sm:text-right"
                >
                  {formattedDate}
                </time>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
