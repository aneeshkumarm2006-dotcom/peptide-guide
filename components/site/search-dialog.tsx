"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  FileText,
  FlaskConical,
  GitCompareArrows,
  Loader2,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import type {
  SearchResponsePayload,
  SearchResultItem,
} from "@/lib/search/types";
import { cn } from "@/lib/utils";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

const QUICK_LINKS = [
  {
    label: "Peptide index",
    description: "A–Z catalogue with evidence grades and status filters",
    href: "/peptides",
    Icon: FlaskConical,
  },
  {
    label: "Reconstitution calculator",
    description: "Vial mg, water mL, and syringe units in your browser",
    href: "/tools/reconstitution-calculator",
    Icon: Calculator,
  },
  {
    label: "Legal-status tracker",
    description: "Dated primary regulatory status and change log",
    href: "/tools/legal-status",
    Icon: ShieldCheck,
  },
  {
    label: "Comparisons",
    description: "Side-by-side X vs Y evidence and dosing tables",
    href: "/compare",
    Icon: GitCompareArrows,
  },
  {
    label: "Glossary",
    description: "Plain-English peptide and reconstitution terms",
    href: "/glossary",
    Icon: BookOpen,
  },
  {
    label: "Guides",
    description: "Evergreen walkthroughs on maths, storage, and rules",
    href: "/guides",
    Icon: FileText,
  },
] as const;

function getEntityLabel(item: SearchResultItem): string {
  if (item.type === "peptide") return "Peptide";
  if (item.type === "glossary") return "Glossary";
  return item.postType === "news" ? "News" : "Guide";
}

export interface SearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Keyboard-accessible modal search dialog triggered from the header button or
 * global ⌘K / Ctrl+K shortcut. Queries `/api/search` with WAI-ARIA 1.2 combobox
 * semantics, focus trap, and Escape dismissal with focus restoration.
 */
export function SearchDialog({ open, onOpenChange }: SearchDialogProps) {
  const router = useRouter();
  const dialogId = useId();
  const titleId = `${dialogId}-title`;
  const inputId = `${dialogId}-input`;
  const listboxId = `${dialogId}-listbox`;

  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const skipFocusRestoreRef = useRef(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmedQuery = query.trim();

  const closeDialog = useCallback(
    (restoreFocus = true) => {
      skipFocusRestoreRef.current = !restoreFocus;
      onOpenChange(false);
    },
    [onOpenChange],
  );

  // Global ⌘K / Ctrl+K shortcut listener
  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        if (open) {
          closeDialog(true);
        } else {
          previousFocusRef.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          onOpenChange(true);
        }
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleGlobalKeyDown, {
        capture: true,
      });
  }, [open, onOpenChange, closeDialog]);

  // Focus input when opened, trap focus, handle Escape, and restore focus on close.
  useEffect(() => {
    if (!open) {
      if (!skipFocusRestoreRef.current && previousFocusRef.current) {
        previousFocusRef.current.focus();
      }
      previousFocusRef.current = null;
      skipFocusRestoreRef.current = false;
      return;
    }

    if (!previousFocusRef.current && document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    function handleModalKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDialog(true);
        return;
      }

      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;

      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusables.length === 0) return;

      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;

      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          !panel.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !panel.contains(document.activeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleModalKeyDown);

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleModalKeyDown);
    };
  }, [open, closeDialog]);

  // Query /api/search when dialog is open and query is non-empty.
  useEffect(() => {
    if (!open || trimmedQuery.length === 0) {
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
          throw new Error(`Search failed with HTTP ${res.status}`);
        }
        const payload = (await res.json()) as SearchResponsePayload;
        if (controller.signal.aborted) return;

        const nextResults = Array.isArray(payload.results)
          ? payload.results
          : [];
        setResults(nextResults);
        setActiveIndex(nextResults.length > 0 ? 0 : -1);
        setHasSearched(true);
      } catch (error) {
        if ((error as { name?: string }).name === "AbortError") return;
        setResults([]);
        setActiveIndex(-1);
        setHasSearched(true);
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
  }, [open, trimmedQuery]);

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    if (nextValue.trim().length === 0) {
      setResults([]);
      setIsLoading(false);
      setHasSearched(false);
      setActiveIndex(-1);
    }
  }

  function navigateTo(href: string) {
    setQuery("");
    setResults([]);
    setHasSearched(false);
    setActiveIndex(-1);
    closeDialog(false);
    router.push(href);
  }

  function handleInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      if (results.length === 0) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
      return;
    }

    if (event.key === "ArrowUp") {
      if (results.length === 0) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      return;
    }

    if (event.key === "Home" && results.length > 0) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }

    if (event.key === "End" && results.length > 0) {
      event.preventDefault();
      setActiveIndex(results.length - 1);
      return;
    }

    if (event.key === "Enter" && results.length > 0) {
      const chosen = activeIndex >= 0 ? results[activeIndex] : results[0];
      if (chosen) {
        event.preventDefault();
        navigateTo(chosen.href);
      }
    }
  }

  if (!open) {
    return null;
  }

  const showResults = trimmedQuery.length > 0 && results.length > 0;
  const showEmpty =
    trimmedQuery.length > 0 && !isLoading && hasSearched && results.length === 0;
  const activeOptionId =
    showResults && activeIndex >= 0
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  const liveAnnouncement = isLoading
    ? "Searching…"
    : hasSearched && trimmedQuery.length > 0
      ? results.length === 0
        ? `No matches found for ${trimmedQuery}.`
        : `${results.length} ${results.length === 1 ? "result" : "results"} available. Use arrow keys to choose and Enter to open.`
      : "";

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-12 sm:pt-20">
      <div
        aria-hidden="true"
        onClick={() => closeDialog(true)}
        className="fixed inset-0 bg-ink/40"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="header-search-dialog"
        className="relative z-10 flex max-h-[82vh] w-full max-w-[640px] flex-col overflow-hidden rounded-[22px] border border-border bg-card shadow-[0_28px_60px_-24px_rgba(12,26,36,0.34)]"
      >
        <h2 id={titleId} className="sr-only">
          Search My Peptide Guide
        </h2>

        {/* Input row */}
        <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
          <Search
            className="h-4.5 w-4.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <label htmlFor={inputId} className="sr-only">
            Search peptides, glossary terms, or guides
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showResults}
            aria-controls={showResults ? listboxId : undefined}
            aria-activedescendant={activeOptionId}
            aria-haspopup="listbox"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search peptides, glossary, or guides…"
            className="h-[44px] min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-eyebrow/85 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />

          {isLoading ? (
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-primary"
              aria-hidden="true"
            />
          ) : query.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                handleQueryChange("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full px-2.5 text-[13px] font-medium text-eyebrow transition-colors hover:bg-muted hover:text-ink"
            >
              Clear
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => closeDialog(true)}
            aria-label="Close search dialog"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-paper-2 text-ink transition-colors hover:bg-muted"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p role="status" aria-live="polite" className="sr-only">
          {liveAnnouncement}
        </p>

        {/* Results or Quick links */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {showResults ? (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Search results"
              className="space-y-1"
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
                    onClick={() => navigateTo(item.href)}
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
                          <LegalStatusBadge
                            status={item.legalStatus}
                            size="sm"
                          />
                        ) : null}
                        {item.evidenceGrade ? (
                          <EvidenceGradeBadge
                            grade={item.evidenceGrade}
                            size="sm"
                          />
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
          ) : showEmpty ? (
            <div className="rounded-xl border border-border-subtle bg-paper-2 p-5 text-center space-y-3">
              <p className="text-[15px] text-ink">
                No matches found for{" "}
                <span className="font-semibold">
                  &ldquo;{trimmedQuery}&rdquo;
                </span>
                .
              </p>
              <p className="text-[13.5px] text-eyebrow">
                Try another spelling or browse the full A–Z index and glossary.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <Link
                  href="/peptides"
                  onClick={() => closeDialog(false)}
                  className="btn btn-light btn-sm"
                >
                  Browse peptides
                </Link>
                <Link
                  href="/glossary"
                  onClick={() => closeDialog(false)}
                  className="btn btn-light btn-sm"
                >
                  Browse glossary
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="px-1 font-mono text-[11.5px] font-medium uppercase tracking-[0.12em] text-eyebrow">
                Popular sections
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {QUICK_LINKS.map(({ label, description, href, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => closeDialog(false)}
                    className="group flex items-start gap-3 rounded-xl border border-border-subtle bg-paper-2 p-3 transition-colors hover:border-border hover:bg-secondary/60"
                  >
                    <Icon
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-medium text-ink group-hover:text-primary">
                        {label}
                      </p>
                      <p className="mt-0.5 text-[12.5px] leading-[1.4] text-eyebrow">
                        {description}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Keyboard hint bar */}
        <div className="hidden items-center justify-between border-t border-border-subtle bg-paper-2 px-4 py-2.5 font-mono text-[11.5px] text-eyebrow sm:flex">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span>Shortcut: ⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
