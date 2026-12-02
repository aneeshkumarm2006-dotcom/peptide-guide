import type { ReactNode } from "react";
import {
  LegalStatusBadge,
  type LegalStatus,
} from "@/components/site/legal-status-badge";
import { cn } from "@/lib/utils";

export interface QuickFactRow {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

export interface QuickFactsTableProps {
  title?: string;
  subtitle?: string;
  legalStatus?: LegalStatus;
  rows: readonly QuickFactRow[];
  className?: string;
}

export function QuickFactsTable({
  title = "Quick facts",
  subtitle,
  legalStatus,
  rows,
  className,
}: QuickFactsTableProps) {
  return (
    <section
      aria-label={title}
      className={cn("card-surface overflow-hidden", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-paper-2 px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-sans text-[16px] font-semibold tracking-[-0.01em] text-ink">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-[13.5px] text-eyebrow">{subtitle}</p>
          ) : null}
        </div>
        {legalStatus ? <LegalStatusBadge status={legalStatus} size="sm" /> : null}
      </div>

      <dl className="divide-y divide-border-subtle">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-baseline sm:gap-4 sm:px-6"
          >
            <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.11em] text-eyebrow">
              {row.label}
            </dt>
            <dd
              className={cn(
                "text-[14.5px] leading-[1.5] text-ink",
                row.mono && "font-mono text-[14px] tabular-nums",
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
