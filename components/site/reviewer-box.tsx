import Link from "next/link";
import { Clock, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PersonRef {
  name: string;
  credentials?: string;
  slug?: string;
  role?: string;
  licenceNumber?: string;
  licenceLookupUrl?: string;
}

export interface ReviewerBoxProps {
  reviewer?: PersonRef | null;
  author?: PersonRef | null;
  lastReviewed?: string;
  className?: string;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => !/^(dr\.?|prof\.?)$/i.test(p));
  if (parts.length === 0) return "MR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Renders a clinical reviewer box ONLY when a real reviewer record is linked (D2).
 * Returns null when no reviewer is linked so pages never make an unverified "reviewed" claim.
 */
export function ReviewerBox({
  reviewer,
  author,
  lastReviewed,
  className,
}: ReviewerBoxProps) {
  if (!reviewer) {
    return null;
  }

  const reviewerLabel = reviewer.credentials
    ? `${reviewer.name}, ${reviewer.credentials}`
    : reviewer.name;

  return (
    <aside
      aria-label="Medical review information"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-status-approved-border bg-status-approved-bg font-mono text-[13px] font-medium text-status-approved-fg"
        >
          {getInitials(reviewer.name)}
        </div>
        <div className="space-y-0.5 text-[14px] leading-[1.45]">
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-ink">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-status-approved-fg"
              aria-hidden="true"
            />
            <span>Medically reviewed by</span>
            {reviewer.slug ? (
              <Link
                href={`/reviewers/${reviewer.slug}`}
                prefetch={false}
                className="font-semibold text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
              >
                {reviewerLabel}
              </Link>
            ) : (
              <span className="font-semibold text-ink">{reviewerLabel}</span>
            )}
          </p>

          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-eyebrow">
            {author ? (
              <span>
                Written by{" "}
                {author.slug ? (
                  <Link
                    href={`/authors/${author.slug}`}
                    prefetch={false}
                    className="text-ink-2 underline decoration-border underline-offset-3 hover:text-primary"
                  >
                    {author.name}
                  </Link>
                ) : (
                  <span className="text-ink-2">{author.name}</span>
                )}
              </span>
            ) : null}
            {reviewer.role ? <span>{reviewer.role}</span> : null}
            {reviewer.licenceNumber ? (
              <span className="font-mono text-[12px]">
                Licence {reviewer.licenceNumber}
              </span>
            ) : null}
          </p>
        </div>
      </div>

      {lastReviewed ? (
        <p className="shrink-0 font-mono text-[12px] tracking-[0.04em] text-eyebrow sm:text-right">
          Last reviewed{" "}
          <span className="font-medium text-ink">{lastReviewed}</span>
        </p>
      ) : null}
    </aside>
  );
}

export interface MedicalReviewPendingProps {
  author?: PersonRef | null;
  lastUpdated?: string;
  className?: string;
}

/**
 * Neutral pre-review notice used on health pages while no medical reviewer is linked (D2).
 * Makes zero "reviewed" claim.
 */
export function MedicalReviewPending({
  author,
  lastUpdated,
  className,
}: MedicalReviewPendingProps) {
  return (
    <aside
      aria-label="Editorial review status"
      className={cn(
        "flex flex-col gap-2.5 rounded-2xl border border-border bg-paper-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-2.5 text-[14px] leading-[1.45]">
        <Clock
          className="mt-0.5 h-4 w-4 shrink-0 text-eyebrow"
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="font-medium text-ink">Medical review pending</p>
          <p className="text-[13px] text-eyebrow">
            Drafted from primary sources and queued for clinical sign-off.{" "}
            {author ? (
              <>
                Written by{" "}
                {author.slug ? (
                  <Link
                    href={`/authors/${author.slug}`}
                    prefetch={false}
                    className="text-ink-2 underline decoration-border underline-offset-3 hover:text-primary"
                  >
                    {author.name}
                  </Link>
                ) : (
                  <span className="text-ink-2">{author.name}</span>
                )}
                .{" "}
              </>
            ) : null}
            <Link
              href="/editorial-policy"
              prefetch={false}
              className="text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
            >
              How our review process works
            </Link>
          </p>
        </div>
      </div>

      {lastUpdated ? (
        <p className="shrink-0 font-mono text-[12px] tracking-[0.04em] text-eyebrow sm:text-right">
          Updated <span className="font-medium text-ink">{lastUpdated}</span>
        </p>
      ) : null}
    </aside>
  );
}
