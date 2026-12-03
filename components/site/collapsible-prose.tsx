"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CollapsibleProseProps {
  children: ReactNode;
  /** Height of the preview in px before the reader expands it. */
  previewHeight?: number;
  expandLabel?: string;
  className?: string;
}

/** Content within this many px of the preview height is shown in full. */
const SHORT_CONTENT_SLACK = 160;

/**
 * Shows the start of a long write-up and folds the rest behind a button.
 * The full text stays in the DOM. It opens on its own when a link, a URL
 * hash or keyboard focus lands inside the folded part.
 */
export function CollapsibleProse({
  children,
  previewHeight = 520,
  expandLabel = "Read the full write-up",
  className,
}: CollapsibleProseProps) {
  const contentId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [short, setShort] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (container.scrollHeight <= previewHeight + SHORT_CONTENT_SLACK) {
      setShort(true);
      return;
    }

    function openFor(id: string): HTMLElement | null {
      if (!id || !container) return null;
      const target = document.getElementById(id);
      if (!target || !container.contains(target)) return null;
      setOpen(true);
      return target;
    }

    function fromHash() {
      const target = openFor(decodeURIComponent(window.location.hash.slice(1)));
      if (target) requestAnimationFrame(() => target.scrollIntoView());
    }

    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
      const href = link?.getAttribute("href");
      if (href) openFor(decodeURIComponent(href.slice(1)));
    }

    function onFocusIn() {
      setOpen(true);
    }

    fromHash();
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick, true);
    container.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick, true);
      container.removeEventListener("focusin", onFocusIn);
    };
  }, [previewHeight]);

  const folded = !open && !short;

  return (
    <div className={className}>
      <div
        id={contentId}
        ref={containerRef}
        className={cn("relative scroll-mt-28", folded && "overflow-hidden")}
        style={folded ? { maxHeight: previewHeight } : undefined}
      >
        {children}
        {folded ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-card"
          />
        ) : null}
      </div>

      {short ? null : (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => {
            if (open) containerRef.current?.scrollIntoView({ block: "start" });
            setOpen(!open);
          }}
          className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-paper-2 px-4 py-2 text-[14px] font-medium text-ink-2 transition-colors hover:border-primary/40 hover:text-primary"
        >
          {open ? "Show less" : expandLabel}
          <ChevronDown
            className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  );
}
