import { cn } from "@/lib/utils";

/** D6 canonical 4-tier evidence scale (A–D). */
export type EvidenceGrade = "A" | "B" | "C" | "D";

export interface EvidenceGradeMeta {
  grade: EvidenceGrade;
  shortLabel: string;
  rungTitle: string;
  description: string;
  badgeClass: string;
}

export const EVIDENCE_GRADES: Readonly<Record<EvidenceGrade, EvidenceGradeMeta>> = {
  A: {
    grade: "A",
    shortLabel: "Strong",
    rungTitle: "Approved drug or >=2 published phase 3 RCTs",
    description:
      "Approved for a defined medical indication, or an unapproved compound backed by at least two published phase 3 randomised controlled trials with consistent endpoints.",
    badgeClass: "bg-grade-a-bg border-grade-a-border text-grade-a-fg",
  },
  B: {
    grade: "B",
    shortLabel: "Moderate",
    rungTitle: "Human clinical trials, consistent results",
    description:
      "Tested in human clinical trials with consistent findings, including unapproved compounds with fewer than two published phase 3 randomised trials.",
    badgeClass: "bg-grade-b-bg border-grade-b-border text-grade-b-fg",
  },
  C: {
    grade: "C",
    shortLabel: "Early",
    rungTitle: "Early human data or strong animal studies",
    description:
      "Small pilot human studies, observational reports, or extensive preclinical data without large randomised trials.",
    badgeClass: "bg-grade-c-bg border-grade-c-border text-grade-c-fg",
  },
  D: {
    grade: "D",
    shortLabel: "Preclinical",
    rungTitle: "Animal or lab studies only",
    description:
      "Cell-culture experiments, animal models, or unverified reports. No reliable clinical trials in people.",
    badgeClass: "bg-grade-d-bg border-grade-d-border text-grade-d-fg",
  },
};

export interface EvidenceGradeBadgeProps {
  grade: EvidenceGrade;
  showLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function EvidenceGradeBadge({
  grade,
  showLabel = false,
  size = "md",
  className,
}: EvidenceGradeBadgeProps) {
  const meta = EVIDENCE_GRADES[grade];

  return (
    <span
      title={`Evidence Grade ${meta.grade}: ${meta.rungTitle}`}
      className={cn(
        "status-badge",
        size === "sm" && "status-badge-sm",
        meta.badgeClass,
        className,
      )}
    >
      <span className="font-mono font-medium tracking-[0.04em]">
        Grade {meta.grade}
      </span>
      {showLabel ? (
        <span className="font-normal">· {meta.shortLabel}</span>
      ) : null}
    </span>
  );
}
