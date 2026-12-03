import type { ReactNode } from "react";
import Link from "next/link";
import { Flag, Info } from "lucide-react";
import { Breadcrumb, type BreadcrumbItem } from "@/components/site/breadcrumb";
import {
  MedicalReviewPending,
  ReviewerBox,
  type PersonRef,
} from "@/components/site/reviewer-box";
import { StickyToc, type TocItem } from "@/components/site/sticky-toc";
import { cn } from "@/lib/utils";

export interface PageShellProps {
  breadcrumbs: readonly BreadcrumbItem[];
  title: string;
  subtitle?: string;
  eyebrow?: string;
  headerMeta?: ReactNode;
  variant?: "standard" | "health";
  reviewer?: PersonRef | null;
  author?: PersonRef | null;
  lastReviewed?: string;
  lastUpdated?: string;
  toc?: readonly TocItem[];
  currentPath?: string;
  /** Full-width block between the header and the main column (e.g. a peptide browser above a TOC layout). */
  beforeContent?: ReactNode;
  /** When true, hides outer shell chrome in @media print so a calculator print-card prints alone on one page. */
  printCardMode?: boolean;
  children: ReactNode;
  className?: string;
}

export function PageShell({
  breadcrumbs,
  title,
  subtitle,
  eyebrow,
  headerMeta,
  variant = "standard",
  reviewer,
  author,
  lastReviewed,
  lastUpdated,
  toc,
  currentPath,
  printCardMode = false,
  beforeContent,
  children,
  className,
}: PageShellProps) {
  const hasToc = Boolean(toc && toc.length > 0);
  const reportHref = currentPath
    ? `/contact?type=error&page=${encodeURIComponent(currentPath)}`
    : "/contact?type=error";
  const printChromeClass = printCardMode ? "print-hide" : undefined;

  return (
    <article className={cn("py-8 sm:py-12", className)}>
      <div className="wrap">
        <div className={printChromeClass}>
          <Breadcrumb items={breadcrumbs} />
        </div>

        <header className={cn("mt-5 max-w-4xl", printChromeClass)}>
          {eyebrow ? <p className="eyebrow mb-3">{eyebrow}</p> : null}
          <h1 className="heading-page">{title}</h1>
          {subtitle ? (
            <p className="lede mt-3.5 max-w-[64ch]">{subtitle}</p>
          ) : null}
          {headerMeta ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {headerMeta}
            </div>
          ) : null}
        </header>

        {variant === "health" ? (
          <div className={cn("mt-6 max-w-4xl", printChromeClass)}>
            {reviewer ? (
              <ReviewerBox
                reviewer={reviewer}
                author={author}
                lastReviewed={lastReviewed}
              />
            ) : (
              <MedicalReviewPending author={author} lastUpdated={lastUpdated} />
            )}
          </div>
        ) : null}

        {beforeContent ? (
          <div className={cn("mt-8 min-w-0", printChromeClass)}>
            {beforeContent}
          </div>
        ) : null}

        {hasToc && toc ? (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_248px] lg:gap-10">
            <aside
              className={cn(
                "order-first lg:order-last lg:sticky lg:top-[92px] lg:self-start",
                printChromeClass,
              )}
            >
              <StickyToc items={toc} />
            </aside>
            <div className="min-w-0 space-y-12">{children}</div>
          </div>
        ) : (
          <div className="mt-8 min-w-0 space-y-12">{children}</div>
        )}

        <PageDisclaimer reportHref={reportHref} className={printChromeClass} />
      </div>
    </article>
  );
}

/** The "educational reference only" note and report link shown at the foot of every page. */
export function PageDisclaimer({
  reportHref,
  className,
}: {
  reportHref: string;
  className?: string;
}) {
  return (
        <aside
          aria-label="Page disclaimer"
          className={cn(
            "mt-14 rounded-2xl border border-border bg-card px-5 py-4 text-[13.5px] leading-[1.55] text-eyebrow",
            className,
          )}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <p className="flex items-start gap-2.5 max-w-[74ch]">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>
                Educational reference only, not medical or legal advice. Maths,
                not prescriptions: cited doses and calculations are for
                reference only, never a personal plan. Consult a licensed
                clinician or pharmacist about your own situation.
              </span>
            </p>
            <Link
              href={reportHref}
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1.5 font-medium text-primary transition-colors hover:text-primary-hover"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              Report an error
            </Link>
          </div>
        </aside>
  );
}
