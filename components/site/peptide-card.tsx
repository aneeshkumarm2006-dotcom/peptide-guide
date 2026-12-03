import Link from "next/link";
import {
  EvidenceGradeBadge,
  type EvidenceGrade,
} from "@/components/site/evidence-grade-badge";
import {
  LegalStatusBadge,
  type LegalStatus,
} from "@/components/site/legal-status-badge";
import { cn } from "@/lib/utils";

export interface PeptideCardProps {
  name: string;
  slug: string;
  category: string;
  summary: string;
  legalStatus: LegalStatus;
  evidenceGrade: EvidenceGrade;
  isPeptide?: boolean;
  className?: string;
}

export function PeptideCard({
  name,
  slug,
  category,
  summary,
  legalStatus,
  evidenceGrade,
  isPeptide = true,
  className,
}: PeptideCardProps) {
  return (
    <Link
      href={`/peptides/${slug}`}
      className={cn(
        "group card-interactive flex flex-col justify-between p-5",
        className,
      )}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11.5px] font-medium uppercase tracking-[0.12em] text-eyebrow">
            {category}
          </span>
          {!isPeptide ? (
            <span className="inline-flex items-center rounded-md border border-border bg-paper-2 px-2 py-0.5 font-mono text-[11px] font-medium text-ink-2">
              Not a peptide
            </span>
          ) : null}
        </div>

        <h3 className="mt-1.5 font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-ink group-hover:text-primary transition-colors">
          {name}
        </h3>

        <p className="mt-2 line-clamp-2 text-[14.5px] leading-[1.55] text-body">
          {summary}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <LegalStatusBadge status={legalStatus} size="sm" />
        <EvidenceGradeBadge grade={evidenceGrade} size="sm" />
      </div>
    </Link>
  );
}
