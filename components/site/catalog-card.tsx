import Link from "next/link";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PeptideThumb } from "@/components/site/peptide-thumb";
import type { CatalogItem } from "@/lib/peptides/catalog";
import { cn } from "@/lib/utils";

export interface CatalogCardProps {
  item: CatalogItem;
  className?: string;
}

/**
 * Peptide card for the browser grids. Kept to what a reader needs to pick a
 * profile: class, name, a two-line summary, then legal status and evidence
 * grade. The whole card opens the profile through a stretched link.
 */
export function CatalogCard({ item, className }: CatalogCardProps) {
  return (
    <article
      data-catalog-card={item.slug}
      className={cn(
        "group card-interactive relative flex flex-col overflow-hidden",
        className,
      )}
    >
      <PeptideThumb name={item.name} oral={item.oral} className="aspect-[2/1]" />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-eyebrow">
            {item.peptideClass}
          </p>
          {!item.isPeptide ? (
            <span className="shrink-0 rounded-md border border-border bg-paper-2 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-ink-2">
              Not a peptide
            </span>
          ) : null}
        </div>
        <h3 className="mt-1.5 font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-ink">
          <Link
            href={`/peptides/${item.slug}`}
            className="transition-colors after:absolute after:inset-0 after:rounded-[20px] after:content-[''] group-hover:text-primary hover:text-primary focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {item.name}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-[14px] leading-[1.55] text-body">
          {item.summary}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
          <LegalStatusBadge status={item.legalStatus} size="sm" />
          <EvidenceGradeBadge grade={item.evidenceGrade} size="sm" />
        </div>
      </div>
    </article>
  );
}
