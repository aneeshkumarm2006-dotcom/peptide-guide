import {
  BookOpen,
  ClipboardCheck,
  FileSearch,
  FileText,
  FlaskConical,
  Scale,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SOURCE_TYPES = [
  { label: "Peer-reviewed trials", Icon: BookOpen },
  { label: "Systematic reviews", Icon: FileSearch },
  { label: "Drug labels and monographs", Icon: FileText },
  { label: "Regulator notices", Icon: Scale },
  { label: "Clinical guidelines", Icon: ClipboardCheck },
  { label: "Pharmacology references", Icon: FlaskConical },
] as const;

interface SourceMarqueeProps {
  className?: string;
}

/**
 * V3 "Where our facts come from" source marquee.
 * Pauses on hover/focus and collapses to a static wrapped list under prefers-reduced-motion.
 */
export function SourceMarquee({ className }: SourceMarqueeProps) {
  return (
    <div className={cn("text-center", className)}>
      <p className="eyebrow">Where our facts come from</p>

      <div
        className="marq mt-6"
        aria-label="Primary source types cited across the guide"
      >
        <div className="marq-track">
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3 pr-10">
            {SOURCE_TYPES.map(({ label, Icon }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2.5 text-[16px] font-medium text-eyebrow whitespace-nowrap"
              >
                <Icon
                  className="h-5 w-5 shrink-0 text-primary/75"
                  aria-hidden="true"
                />
                <span>{label}</span>
              </span>
            ))}
          </div>

          <div
            aria-hidden="true"
            className="marq-duplicate flex items-center gap-x-10 pr-10"
          >
            {SOURCE_TYPES.map(({ label, Icon }) => (
              <span
                key={`dup-${label}`}
                className="inline-flex items-center gap-2.5 text-[16px] font-medium text-eyebrow whitespace-nowrap"
              >
                <Icon
                  className="h-5 w-5 shrink-0 text-primary/75"
                  aria-hidden="true"
                />
                <span>{label}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
