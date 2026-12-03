import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import type { ComparisonSummaryDTO } from "@/lib/data/types";
import { cn } from "@/lib/utils";

export interface ComparisonListProps {
  items: readonly ComparisonSummaryDTO[];
  headingLevel?: "h3" | "h4";
  className?: string;
}

/**
 * Compact list of comparison links: the pair's title and both legal statuses.
 * The verdict lives on the comparison page, so the list stays scannable.
 */
export function ComparisonList({
  items,
  headingLevel = "h3",
  className,
}: ComparisonListProps) {
  if (items.length === 0) return null;
  const Heading = headingLevel;

  return (
    <ul
      className={cn(
        "grid grid-cols-1 gap-px overflow-hidden rounded-[20px] border border-border bg-border-subtle md:grid-cols-2",
        className,
      )}
    >
      {items.map((item) => (
        <li
          key={item.id}
          className="bg-card md:[&:last-child:nth-child(odd)]:col-span-2"
        >
          <Link
            href={`/compare/${item.slug}`}
            prefetch={false}
            className="group flex h-full items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-paper-2"
          >
            <div className="min-w-0">
              <Heading className="font-serif text-[19px] font-normal leading-[1.25] tracking-[-0.01em] text-ink transition-colors group-hover:text-primary">
                {item.title}
              </Heading>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <LegalStatusBadge status={item.peptideA.legalStatus} size="sm" />
                <span className="font-mono text-[11px] text-eyebrow">vs</span>
                <LegalStatusBadge status={item.peptideB.legalStatus} size="sm" />
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-eyebrow transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
