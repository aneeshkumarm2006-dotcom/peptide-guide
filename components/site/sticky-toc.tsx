"use client";

import { useEffect, useState } from "react";
import { ChevronDown, List } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TocItem {
  id: string;
  label: string;
}

interface StickyTocProps {
  items: readonly TocItem[];
  title?: string;
  className?: string;
}

export function StickyToc({
  items,
  title = "On this page",
  className,
}: StickyTocProps) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          );
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-88px 0px -65% 0px",
        threshold: 0,
      },
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <div className={cn("w-full", className)}>
      {/* Mobile compact disclosure */}
      <details className="rounded-2xl border border-border bg-card lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[14px] font-medium text-ink [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2">
            <List className="h-4 w-4 text-primary" aria-hidden="true" />
            {title}
          </span>
          <ChevronDown className="h-4 w-4 text-eyebrow" aria-hidden="true" />
        </summary>
        <nav aria-label={title} className="border-t border-border-subtle px-4 py-3">
          <ol className="space-y-2 text-[14px]">
            {items.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={cn(
                    "block py-0.5 transition-colors hover:text-primary",
                    activeId === item.id
                      ? "font-medium text-primary"
                      : "text-body",
                  )}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </details>

      {/* Desktop sticky rail */}
      <nav
        aria-label={title}
        className="hidden lg:block rounded-2xl border border-border bg-card p-5"
      >
        <p className="eyebrow">{title}</p>
        <ol className="mt-4 space-y-1 border-l border-border">
          {items.map((item) => {
            const isActive = activeId === item.id;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  aria-current={isActive ? "location" : undefined}
                  className={cn(
                    "-ml-px block border-l-2 py-1.5 pl-3.5 text-[14px] leading-[1.35] transition-colors",
                    isActive
                      ? "border-primary font-medium text-primary"
                      : "border-transparent text-body hover:border-accent-2 hover:text-ink",
                  )}
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
