import {
  EVIDENCE_GRADES,
  type EvidenceGrade,
} from "@/components/site/evidence-grade-badge";
import { cn } from "@/lib/utils";

const ORDERED_GRADES: readonly EvidenceGrade[] = ["A", "B", "C", "D"];

export interface EvidenceLadderProps {
  activeGrade: EvidenceGrade;
  note?: string;
  className?: string;
}

/**
 * 4-rung evidence ladder restyled from V3's 5-rung ladder to match D6 (grades A–D).
 */
export function EvidenceLadder({
  activeGrade,
  note,
  className,
}: EvidenceLadderProps) {
  return (
    <div className={cn("space-y-3", className)}>
      <ol
        aria-label="Evidence grade ladder from A to D"
        className="grid gap-2"
      >
        {ORDERED_GRADES.map((grade) => {
          const meta = EVIDENCE_GRADES[grade];
          const isActive = grade === activeGrade;

          return (
            <li
              key={grade}
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "flex items-start gap-3 rounded-[12px] border px-3.5 py-2.5 text-[14px] leading-[1.45] transition-colors",
                isActive
                  ? "border-accent-2 bg-secondary text-ink"
                  : "border-border-subtle bg-paper-2 text-eyebrow",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[12px] font-medium",
                  isActive
                    ? "bg-primary text-white shadow-[0_0_0_3px_rgba(14,90,122,0.16)]"
                    : "border border-border bg-card text-eyebrow",
                )}
              >
                {grade}
              </span>
              <div className="min-w-0">
                <p className={cn(isActive ? "font-semibold text-ink" : "font-medium text-ink-2")}>
                  {meta.rungTitle}
                  {isActive ? (
                    <span className="sr-only"> (current evidence grade)</span>
                  ) : null}
                </p>
                {isActive ? (
                  <p className="mt-0.5 text-[13.5px] text-body">
                    {meta.description}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      {note ? (
        <p className="text-[14px] leading-[1.55] text-body">{note}</p>
      ) : null}
    </div>
  );
}
