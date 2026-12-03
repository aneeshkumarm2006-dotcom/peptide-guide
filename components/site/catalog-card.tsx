import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PeptideThumb } from "@/components/site/peptide-thumb";
import type { CatalogItem } from "@/lib/peptides/catalog";
import { cn } from "@/lib/utils";

export interface CatalogCardProps {
  item: CatalogItem;
  /** Hide the category chip for the category page the card sits on. */
  currentCategory?: string;
  className?: string;
}

const MAX_CHIPS = 3;

/**
 * Peptide card for the browser grids: placeholder shot, status, class, short
 * summary, category chips, evidence grade and route, then profile and
 * calculator links. The whole card opens the profile through a stretched link.
 */
export function CatalogCard({ item, currentCategory, className }: CatalogCardProps) {
  const chips = item.categories.filter((c) => c.slug !== currentCategory);
  const shown = chips.slice(0, MAX_CHIPS);
  const hidden = chips.length - shown.length;
  const profileHref = `/peptides/${item.slug}`;

  return (
    <article
      data-catalog-card={item.slug}
      className={cn(
        "group card-interactive relative flex flex-col overflow-hidden",
        className,
      )}
    >
      <div className="relative">
        <PeptideThumb name={item.name} oral={item.oral} />
        <div className="absolute left-3 top-3">
          <LegalStatusBadge status={item.legalStatus} size="sm" />
        </div>
        {!item.isPeptide ? (
          <span className="absolute right-3 top-3 inline-flex items-center rounded-md border border-border bg-card px-2 py-1 font-mono text-[11px] font-medium text-ink-2">
            Not a peptide
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-eyebrow">
          {item.peptideClass}
        </p>
        <h3 className="mt-2 font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-ink">
          <Link
            href={profileHref}
            className="transition-colors after:absolute after:inset-0 after:rounded-[20px] after:content-[''] group-hover:text-primary hover:text-primary focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {item.name}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-[14px] leading-[1.55] text-body">
          {item.summary}
        </p>

        {shown.length > 0 ? (
          <div className="mt-4">
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-eyebrow">
              {currentCategory ? "Also in" : "Categories"}
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {shown.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/categories/${category.slug}`}
                    prefetch={false}
                    className="relative z-10 inline-flex items-center rounded-lg border border-border bg-paper-2 px-2.5 py-1 text-[12.5px] font-medium text-ink-2 transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
              {hidden > 0 ? (
                <li className="inline-flex items-center px-1 font-mono text-[12px] text-eyebrow">
                  +{hidden}
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-3.5">
            <EvidenceGradeBadge
              grade={item.evidenceGrade}
              size="sm"
              className="shrink-0"
            />
            {item.route ? (
              <span
                className="min-w-0 truncate text-right text-[12.5px] text-eyebrow"
                title={item.route}
              >
                {item.route}
              </span>
            ) : null}
          </div>

          <div
            className={cn(
              "mt-3.5 grid gap-2",
              item.calculatorHref ? "grid-cols-2" : "grid-cols-1",
            )}
          >
            {item.calculatorHref ? (
              <Link
                href={item.calculatorHref}
                prefetch={false}
                className="btn btn-light btn-sm relative z-10 gap-1.5 px-2.5"
              >
                <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
                Calculator
              </Link>
            ) : null}
            <Link
              href={profileHref}
              tabIndex={-1}
              aria-hidden="true"
              className="btn btn-dark btn-sm relative z-10 gap-1.5 px-2.5"
            >
              Profile
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
