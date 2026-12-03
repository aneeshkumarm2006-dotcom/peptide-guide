import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LEGAL_STATUS_CONFIG } from "@/components/site/legal-status-badge";
import { LEGAL_STATUSES, type LegalStatus } from "@/lib/schemas/constants";
import { cn } from "@/lib/utils";

export interface CategoryPeptideRef {
  name: string;
  legalStatus: LegalStatus;
}

const BAR_TONE: Record<LegalStatus, string> = {
  approved: "bg-status-approved-fg",
  compoundable: "bg-status-compoundable-fg",
  "research-only": "bg-status-research-fg",
  restricted: "bg-status-restricted-fg",
};

/** Lighter tones for the bar on the dark lead card. */
const BAR_TONE_INVERTED: Record<LegalStatus, string> = {
  approved: "bg-status-approved-border",
  compoundable: "bg-status-compoundable-border",
  "research-only": "bg-status-research-border",
  restricted: "bg-status-restricted-border",
};

/**
 * Proportional bar of legal statuses with a one-line legend. Shows at a glance
 * how much of a category is approved medicine versus research compounds.
 */
export function StatusMixBar({
  peptides,
  inverted = false,
}: {
  peptides: readonly CategoryPeptideRef[];
  inverted?: boolean;
}) {
  const total = peptides.length;
  if (total === 0) return null;
  const parts = LEGAL_STATUSES.map((status) => ({
    status,
    count: peptides.filter((p) => p.legalStatus === status).length,
  })).filter((part) => part.count > 0);

  return (
    <div>
      <div
        className={cn(
          "flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full",
          inverted ? "bg-white/15" : "bg-border-subtle",
        )}
        aria-hidden="true"
      >
        {parts.map((part) => (
          <span
            key={part.status}
            className={(inverted ? BAR_TONE_INVERTED : BAR_TONE)[part.status]}
            style={{ width: `${(part.count / total) * 100}%` }}
          />
        ))}
      </div>
      <p
        className={cn(
          "mt-2 font-mono text-[11.5px] tabular-nums",
          inverted ? "text-white/75" : "text-eyebrow",
        )}
      >
        {parts
          .map(
            (part) =>
              `${part.count} ${LEGAL_STATUS_CONFIG[part.status].label.toLowerCase()}`,
          )
          .join(" · ")}
      </p>
    </div>
  );
}

function includesLine(peptides: readonly CategoryPeptideRef[]): string {
  const names = peptides.slice(0, 3).map((p) => p.name);
  const rest = peptides.length - names.length;
  if (names.length === 0) return "";
  return rest > 0 ? `${names.join(", ")} and ${rest} more` : names.join(", ");
}

export interface CategoryCardProps {
  name: string;
  slug: string;
  intro: string;
  /** Published peptides in the category, approved medicines first. */
  peptides: readonly CategoryPeptideRef[];
  headingLevel?: "h2" | "h3";
  className?: string;
}

/** A category (goal hub) card: name, count, intro, status mix and who is in it. */
export function CategoryCard({
  name,
  slug,
  intro,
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
      className={cn("group card-interactive flex flex-col p-5 sm:p-6", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <Heading className="font-serif text-[23px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
          {name}
        </Heading>
        <span
          data-goal-count={slug}
          className="mt-1 shrink-0 rounded-full border border-border bg-paper-2 px-2.5 py-0.5 font-mono text-[12px] tabular-nums text-eyebrow"
        >
          {count} {count === 1 ? "peptide" : "peptides"}
        </span>
      </div>

      <p className="mt-2.5 line-clamp-3 text-[14.5px] leading-[1.58] text-body">
        {intro}
      </p>

      <div className="mt-auto pt-5">
        <StatusMixBar peptides={peptides} />
      </div>

      {count > 0 ? (
        <p className="mt-3 text-[13.5px] leading-[1.5] text-ink-2">
          <span className="text-eyebrow">Includes </span>
          {includesLine(peptides)}
        </p>
      ) : null}

      <span className="mt-5 flex items-center justify-between gap-2 border-t border-border-subtle pt-3.5 text-[14px] font-medium text-primary">
        View peptides
        <ArrowRight
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}

/** Lead card on the categories page that opens the full peptide list. */
export function AllPeptidesCard({
  peptides,
  categoryCount,
  className,
}: {
  peptides: readonly CategoryPeptideRef[];
  categoryCount: number;
  className?: string;
}) {
  return (
    <Link
      href="/peptides"
      data-goal-card="all"
      className={cn(
        "group flex flex-col rounded-[20px] border border-primary bg-primary p-5 text-white transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-20px_rgba(14,90,122,0.55)] sm:p-6",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-serif text-[23px] font-normal leading-[1.2] tracking-[-0.02em]">
          All peptides
        </h2>
        <span className="mt-1 shrink-0 rounded-full border border-white/25 px-2.5 py-0.5 font-mono text-[12px] tabular-nums text-white/85">
          {peptides.length} {peptides.length === 1 ? "peptide" : "peptides"}
        </span>
      </div>
      <p className="mt-2.5 text-[14.5px] leading-[1.58] text-white/85">
        Every published profile in one list, across all {categoryCount}{" "}
        categories. Filter by legal status, evidence grade or compound class.
      </p>
      <div className="mt-auto pt-5">
        <StatusMixBar peptides={peptides} inverted />
      </div>
      <span className="mt-5 flex items-center justify-between gap-2 border-t border-white/20 pt-3.5 text-[14px] font-medium">
        Browse all peptides
        <ArrowRight
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}
