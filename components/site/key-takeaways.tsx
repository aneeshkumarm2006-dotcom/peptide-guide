import type { ReactNode } from "react";
import { AlertTriangle, BookmarkCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export interface KeyTakeawaysProps {
  title?: string;
  eyebrow?: string;
  items?: readonly string[];
  children?: ReactNode;
  variant?: "takeaways" | "note" | "caution";
  className?: string;
}

const VARIANT_STYLES = {
  takeaways: {
    container: "border-accent-2 bg-card border-l-[4px] border-l-primary",
    iconColor: "text-primary",
    Icon: BookmarkCheck,
    defaultEyebrow: "Key takeaways",
  },
  note: {
    container: "border-border bg-paper-2 border-l-[4px] border-l-accent",
    iconColor: "text-teal-text",
    Icon: Info,
    defaultEyebrow: "Reference note",
  },
  caution: {
    container:
      "border-status-research-border bg-status-research-bg/65 border-l-[4px] border-l-status-research-fg",
    iconColor: "text-status-research-fg",
    Icon: AlertTriangle,
    defaultEyebrow: "Important context",
  },
} as const;

export function KeyTakeaways({
  title,
  eyebrow,
  items,
  children,
  variant = "takeaways",
  className,
}: KeyTakeawaysProps) {
  const style = VARIANT_STYLES[variant];
  const Icon = style.Icon;
  const label = eyebrow ?? style.defaultEyebrow;

  return (
    <aside
      aria-label={title ?? label}
      className={cn(
        "rounded-2xl border px-5 py-5 sm:px-6 sm:py-6",
        style.container,
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className={cn("h-4 w-4 shrink-0", style.iconColor)} aria-hidden="true" />
        <span className="eyebrow text-ink-2">{label}</span>
      </div>

      {title ? (
        <h3 className="mt-2 font-serif text-[21px] font-normal leading-[1.25] tracking-[-0.02em] text-ink">
          {title}
        </h3>
      ) : null}

      {items && items.length > 0 ? (
        <ul className="mt-3.5 space-y-2.5 text-[15px] leading-[1.58] text-ink-2">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {children ? (
        <div className="mt-3 text-[15px] leading-[1.6] text-ink-2">
          {children}
        </div>
      ) : null}
    </aside>
  );
}
