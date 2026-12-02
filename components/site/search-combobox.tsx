"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Search, X } from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import type {
  SearchResponsePayload,
  SearchResultItem,
} from "@/lib/search/types";
import { cn } from "@/lib/utils";

export interface SearchComboboxProps {
  id?: string;
  label?: string;
  placeholder?: string;
  className?: string;
}

function getEntityLabel(item: SearchResultItem): string {
  if (item.type === "peptide") return "Peptide";
  if (item.type === "glossary") return "Glossary";
  return item.postType === "news" ? "News" : "Guide";
}

/**
 * Keyboard-accessible WAI-ARIA 1.2 combobox querying `/api/search`.
 * Supports ArrowDown/ArrowUp/Enter/Escape navigation and announces result counts
 * to assistive technologies without trapping page focus.
 */
export function SearchCombobox({
  id,
  label = "Search peptides, glossary terms, or guides",
  placeholder = "Search peptides, glossary, or guides…",
  className,
}: SearchComboboxProps) {
  const generatedId = useId();
  const inputId = id ?? `site-search-${generatedId}`;
  const listboxId = `${inputId}-listbox`;

  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const trimmedQuery = query.trim();

  // Fetch autocomplete matches from /api/search with abort + light debounce.
  useEffect(() => {
    if (trimmedQuery.length === 0) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmedQuery)}&limit=8`,
          {
            signal: controller.signal,
            headers: { Accept: "application/json" },
          },
        );
        if (!res.ok) {
          throw new Error(`Search request failed with status ${res.status}`);
        }
        const payload = (await res.json()) as SearchResponsePayload;
        if (controller.signal.aborted) return;

        const nextResults = Array.isArray(payload.results)
          ? payload.results
          : [];
        setResults(nextResults);
        setActiveIndex(-1);
        setHasSearched(true);
        setIsOpen(true);
      } catch (error) {
        if ((error as { name?: string }).name === "AbortError") return;
        setResults([]);
        setHasSearched(true);
        setIsOpen(true);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 140);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery]);

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    if (nextValue.trim().length === 0) {
      setResults([]);
      setIsOpen(false);
      setIsLoading(false);
      setHasSearched(false);
      setActiveIndex(-1);
    }
  }

  // Dismiss popup on outside click.
  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const showListbox = isOpen && results.length > 0;
  const showEmptyState =
    isOpen && !isLoading && hasSearched && trimmedQuery.length > 0 && results.length === 0;
  const activeOptionId =
    showListbox && activeIndex >= 0
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  function navigateTo(item: SearchResultItem) {
    setIsOpen(false);
    setActiveIndex(-1);
    router.push(item.href);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      if (results.length === 0) return;
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(0);
      } else {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      if (results.length === 0) return;
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(results.length - 1);
      } else {
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
      return;
    }

    if (event.key === "Enter") {
      if (showListbox) {
        const chosen =
          activeIndex >= 0 ? results[activeIndex] : results[0];
        if (chosen) {
          event.preventDefault();
          navigateTo(chosen);
        }
      }
      return;
    }

    if (event.key === "Escape") {
      if (isOpen) {
        event.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
      } else if (query.length > 0) {
        event.preventDefault();
        handleQueryChange("");
      }
      return;
    }

    if (event.key === "Tab") {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  }

  const liveAnnouncement = isLoading
    ? "Searching…"
    : hasSearched && trimmedQuery.length > 0
      ? results.length === 0
        ? `No matches found for ${trimmedQuery}.`
        : `${results.length} ${results.length === 1 ? "result" : "results"} available. Use up and down arrows to choose and Enter to open.`
      : "";

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>

      <div className="flex items-center rounded-full border border-border bg-card pl-4 pr-2 shadow-[0_14px_30px_-22px_rgba(14,90,122,0.34)] transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
        <Search
          className="h-4 w-4 shrink-0 text-eyebrow"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showListbox}
          aria-controls={showListbox ? listboxId : undefined}
          aria-activedescendant={activeOptionId}
          aria-haspopup="listbox"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            handleQueryChange(event.target.value);
          }}
          onFocus={() => {
            if (results.length > 0) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="h-[52px] min-w-0 flex-1 bg-transparent px-3 text-[15.5px] text-ink placeholder:text-eyebrow/85 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />

        {isLoading ? (
          <Loader2
            className="mr-2 h-4 w-4 shrink-0 animate-spin text-primary"
            aria-hidden="true"
          />
        ) : query.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
              setIsOpen(false);
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="mr-1 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-eyebrow transition-colors hover:bg-muted hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Screen-reader status updates */}
      <p role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </p>

      {/* Autocomplete listbox popup */}
      {showListbox ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute inset-x-0 top-[calc(100%+8px)] z-40 max-h-[380px] overflow-y-auto rounded-2xl border border-border bg-card p-1.5 text-left shadow-[0_24px_48px_-20px_rgba(12,26,36,0.24)]"
        >
          {results.map((item, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <li
                key={`${item.type}-${item.slug}`}
                id={`${listboxId}-option-${idx}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseDown={(event) => {
                  // Prevent input blur before click navigation fires
                  event.preventDefault();
                }}
                onClick={() => navigateTo(item)}
                className={cn(
                  "flex cursor-pointer items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 transition-colors",
                  isSelected
                    ? "bg-secondary text-ink"
                    : "text-ink hover:bg-paper-2",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-primary">
                      {getEntityLabel(item)}
                    </span>
                    <span className="font-medium text-[15px] text-ink">
                      {item.title}
                    </span>
                    {item.legalStatus ? (
                      <LegalStatusBadge status={item.legalStatus} size="sm" />
                    ) : null}
                    {item.evidenceGrade ? (
                      <EvidenceGradeBadge grade={item.evidenceGrade} size="sm" />
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-[13.5px] text-body">
                    {item.subtitle}
                  </p>
                </div>

                <ArrowRight
                  className={cn(
                    "mt-1 h-4 w-4 shrink-0 transition-transform",
                    isSelected
                      ? "translate-x-0.5 text-primary"
                      : "text-eyebrow/70",
                  )}
                  aria-hidden="true"
                />
              </li>
            );
          })}
        </ul>
      ) : null}

      {/* Empty state kept outside role="listbox" for strict ARIA compliance */}
      {showEmptyState ? (
        <div className="absolute inset-x-0 top-[calc(100%+8px)] z-40 rounded-2xl border border-border bg-card px-4 py-3.5 text-left text-[14px] text-body shadow-[0_24px_48px_-20px_rgba(12,26,36,0.2)]">
          No matches found for{" "}
          <span className="font-medium text-ink">
            &ldquo;{trimmedQuery}&rdquo;
          </span>
          . Try another name or browse the full A–Z peptide index.
        </div>
      ) : null}
    </div>
  );
}
