import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqAccordionProps {
  items: readonly FaqItem[];
  defaultOpenFirst?: boolean;
  className?: string;
}

/**
 * Native <details>/<summary> FAQ accordion matching V3's exact spacing and border rhythm.
 * Ships zero client JavaScript and works with full keyboard and screen-reader support.
 */
export function FaqAccordion({
  items,
  defaultOpenFirst = false,
  className,
}: FaqAccordionProps) {
  if (items.length === 0) return null;

  return (
    <div className={cn("faq-list", className)}>
      {items.map((item, index) => (
        <details key={item.question} open={defaultOpenFirst && index === 0}>
          <summary>
            <span>{item.question}</span>
            <Plus className="faq-plus h-5 w-5" aria-hidden="true" />
          </summary>
          <p className="faq-answer">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
