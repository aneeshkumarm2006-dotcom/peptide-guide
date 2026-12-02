import Link from "next/link";
import { ArrowRight } from "lucide-react";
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
  route?: string;
  halfLife?: string;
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
  route,
  halfLife,
  className,
}: PeptideCardProps) {
  return (
    <Link
      href={`/peptides/${slug}`}
      className={cn(
        "group card-interactive flex flex-col justify-between p-5 sm:p-6",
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

        <h3 className="mt-2.5 font-serif text-[23px] font-normal leading-[1.2] tracking-[-0.02em] text-ink group-hover:text-primary transition-colors">
          {name}
        </h3>

        <p className="mt-2 text-[14.5px] leading-[1.55] text-body">{summary}</p>
      </div>

      <div className="mt-5 space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <LegalStatusBadge status={legalStatus} size="sm" />
          <EvidenceGradeBadge grade={evidenceGrade} size="sm" />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-3 text-[13px]">
          <span className="truncate font-mono text-[12px] text-eyebrow">
            {[route, halfLife].filter(Boolean).join(" · ") || "Profile"}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-primary-hover">
            Read profile
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}
