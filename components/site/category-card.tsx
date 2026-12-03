import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { LegalStatus } from "@/lib/schemas/constants";
import { cn } from "@/lib/utils";

export interface CategoryPeptideRef {
  name: string;
  legalStatus: LegalStatus;
}

function includesLine(peptides: readonly CategoryPeptideRef[]): string {
  const names = peptides.slice(0, 3).map((p) => p.name);
  const rest = peptides.length - names.length;
  if (names.length === 0) return "";
  return rest > 0 ? `${names.join(", ")} +${rest} more` : names.join(", ");
}

function countLabel(count: number): string {
  return `${count} ${count === 1 ? "peptide" : "peptides"}`;
}

export interface CategoryCardProps {
  name: string;
  slug: string;
  /** Published peptides in the category, approved medicines first. */
  peptides: readonly CategoryPeptideRef[];
  headingLevel?: "h2" | "h3";
  className?: string;
}

/** A category (goal hub) tile: name, count and the first few peptides in it. */
export function CategoryCard({
  name,
  slug,
  peptides,
  headingLevel = "h2",
  className,
}: CategoryCardProps) {
  const Heading = headingLevel;
  const count = peptides.length;

  return (
    <Link
      href={`/categories/${slug}`}
      prefetch={false}
      data-goal-card={slug}
      className={cn("group card-interactive flex flex-col p-5", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <Heading className="font-serif text-[21px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
          {name}
        </Heading>
        <ArrowRight
          className="mt-1 h-4 w-4 shrink-0 text-eyebrow transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden="true"
        />
      </div>
      <p
        data-goal-count={slug}
        className="mt-1 font-mono text-[12px] tabular-nums text-eyebrow"
      >
        {countLabel(count)}
      </p>
      {count > 0 ? (
        <p className="mt-auto line-clamp-2 pt-4 text-[13.5px] leading-[1.5] text-ink-2">
          {includesLine(peptides)}
        </p>
      ) : null}
    </Link>
  );
}

/** Lead tile on the categories page that opens the full peptide list. */
export function AllPeptidesCard({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  return (
    <Link
      href="/peptides"
      data-goal-card="all"
      className={cn(
        "group flex flex-col rounded-[20px] border border-primary bg-primary p-5 text-white transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-20px_rgba(14,90,122,0.55)]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-serif text-[21px] font-normal leading-[1.2] tracking-[-0.02em]">
          All peptides
        </h2>
        <ArrowRight
          className="mt-1 h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </div>
      <p className="mt-1 font-mono text-[12px] tabular-nums text-white/75">
        {countLabel(count)}
      </p>
      <p className="mt-auto pt-4 text-[13.5px] leading-[1.5] text-white/85">
        Every profile in one list, with filters.
      </p>
    </Link>
  );
}
