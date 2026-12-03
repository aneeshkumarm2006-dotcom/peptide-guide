"use client";

import { useId, useMemo, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { CatalogCard } from "@/components/site/catalog-card";
import { EVIDENCE_GRADES as GRADE_META } from "@/components/site/evidence-grade-badge";
import { LEGAL_STATUS_CONFIG } from "@/components/site/legal-status-badge";
import {
  applyCatalogFilters,
  CATALOG_SORTS,
  countFacet,
  createCatalogFilters,
  hasActiveCatalogFilters,
  listCatalogClasses,
  toggleValue,
  type CatalogCategoryRef,
  type CatalogFacet,
  type CatalogFilterState,
  type CatalogItem,
  type CatalogSort,
} from "@/lib/peptides/catalog";
import { EVIDENCE_GRADES, LEGAL_STATUSES } from "@/lib/schemas/constants";
import { cn } from "@/lib/utils";

export interface CatalogBrowserProps {
  items: readonly CatalogItem[];
  /** Pass to show the category facet (the all-peptides page). */
  categories?: readonly CatalogCategoryRef[];
  defaultSort?: CatalogSort;
  /** Accessible name for the results region. */
  label: string;
}

interface FacetOption {
  value: string;
  label: string;
}

const COLLAPSED_LIMIT = 6;

/** Short lists (a single category) read better as a plain grid with no filter panel. */
const FILTER_MIN_ITEMS = 13;

function FacetGroup({
  title,
  facet,
  options,
  selected,
  counts,
  onToggle,
}: {
  title: string;
  facet: CatalogFacet;
  options: readonly FacetOption[];
  selected: readonly string[];
  counts: Map<string, number>;
  onToggle: (facet: CatalogFacet, value: string) => void;
}) {
  const uid = useId();
  const [expanded, setExpanded] = useState(false);
  if (options.length === 0) return null;

  const canCollapse = options.length > COLLAPSED_LIMIT;
  const visible =
    canCollapse && !expanded
      ? options.filter(
          (option, index) =>
            index < COLLAPSED_LIMIT || selected.includes(option.value),
        )
      : options;

  return (
    <fieldset className="border-t border-border-subtle pt-5">
      <legend className="float-left mb-3 w-full text-[13.5px] font-semibold text-ink">
        {title}
      </legend>
      <ul className="clear-both space-y-1">
        {visible.map((option) => {
          const id = `${uid}-${option.value}`;
          const count = counts.get(option.value) ?? 0;
          const checked = selected.includes(option.value);
          const disabled = count === 0 && !checked;
          return (
            <li key={option.value}>
              <label
                htmlFor={id}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[14px] text-ink-2 transition-colors hover:bg-paper",
                  disabled && "cursor-default text-eyebrow/60 hover:bg-transparent",
                )}
              >
                <input
                  id={id}
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onToggle(facet, option.value)}
                  className="h-4 w-4 shrink-0 cursor-pointer rounded border-input accent-primary disabled:cursor-default"
                />
                <span className="min-w-0 flex-1 leading-snug">{option.label}</span>
                <span className="font-mono text-[12px] tabular-nums text-eyebrow">
                  {count}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {canCollapse ? (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="mt-2 cursor-pointer px-1.5 text-[13.5px] font-medium text-primary underline-offset-3 hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${options.length}`}
        </button>
      ) : null}
    </fieldset>
  );
}

/**
 * Client filter island for peptide grids: a sticky filter sidebar (search,
 * category, legal status, evidence grade, class) with live counts, a sort
 * control, removable filter chips and the card grid. State stays local so the
 * page itself remains static.
 */
export function CatalogBrowser({
  items,
  categories,
  defaultSort = "approved-first",
  label,
}: CatalogBrowserProps) {
  const uid = useId();
  const [filters, setFilters] = useState<CatalogFilterState>(() =>
    createCatalogFilters(defaultSort),
  );
  const [panelOpen, setPanelOpen] = useState(false);

  const visible = useMemo(() => applyCatalogFilters(items, filters), [items, filters]);
  const isFiltered = hasActiveCatalogFilters(filters);

  const classOptions = useMemo<FacetOption[]>(
    () => listCatalogClasses(items).map((value) => ({ value, label: value })),
    [items],
  );
  const categoryOptions = useMemo<FacetOption[]>(
    () => (categories ?? []).map((c) => ({ value: c.slug, label: c.name })),
    [categories],
  );
  const statusOptions = useMemo<FacetOption[]>(
    () =>
      LEGAL_STATUSES.map((value) => ({
        value,
        label: LEGAL_STATUS_CONFIG[value].label,
      })),
    [],
  );
  const gradeOptions = useMemo<FacetOption[]>(
    () =>
      EVIDENCE_GRADES.map((value) => ({
        value,
        label: `Grade ${value} · ${GRADE_META[value].shortLabel}`,
      })),
    [],
  );

  const counts = useMemo(
    () => ({
      categories: countFacet(items, filters, "categories"),
      statuses: countFacet(items, filters, "statuses"),
      grades: countFacet(items, filters, "grades"),
      classes: countFacet(items, filters, "classes"),
    }),
    [items, filters],
  );

  function toggle(facet: CatalogFacet, value: string) {
    setFilters((prev) => ({
      ...prev,
      [facet]: toggleValue(prev[facet] as string[], value),
    }));
  }

  function clearAll() {
    setFilters((prev) => ({ ...createCatalogFilters(prev.sort) }));
  }

  const labelFor: Record<CatalogFacet, (value: string) => string> = {
    categories: (v) => categoryOptions.find((o) => o.value === v)?.label ?? v,
    classes: (v) => v,
    statuses: (v) => statusOptions.find((o) => o.value === v)?.label ?? v,
    grades: (v) => `Grade ${v}`,
  };

  const activeChips = (
    ["categories", "statuses", "grades", "classes"] as const
  ).flatMap((facet) =>
    (filters[facet] as string[]).map((value) => ({
      facet,
      value,
      text: labelFor[facet](value),
    })),
  );

  const selectedCount = activeChips.length + (filters.query.trim() ? 1 : 0);
  const showFilters = items.length >= FILTER_MIN_ITEMS;

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-6",
        showFilters && "lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-8",
      )}
    >
      {showFilters ? (
      <aside aria-label="Filter peptides" className="lg:self-start lg:sticky lg:top-[92px]">
        <button
          type="button"
          onClick={() => setPanelOpen((open) => !open)}
          aria-expanded={panelOpen}
          aria-controls={`${uid}-panel`}
          className="btn btn-light btn-sm btn-wide lg:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {panelOpen ? "Hide filters" : "Filters"}
          {selectedCount > 0 ? (
            <span className="rounded-full bg-primary px-2 py-0.5 font-mono text-[11px] text-white">
              {selectedCount}
            </span>
          ) : null}
        </button>

        <div
          id={`${uid}-panel`}
          className={cn(
            "card-surface mt-3 p-5 lg:mt-0 lg:block lg:max-h-[calc(100vh-112px)] lg:overflow-y-auto",
            panelOpen ? "block" : "hidden",
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
              Filters
            </p>
            {isFiltered ? (
              <button
                type="button"
                onClick={clearAll}
                className="cursor-pointer text-[13.5px] font-medium text-primary underline-offset-3 hover:underline"
              >
                Clear all
              </button>
            ) : null}
          </div>

          <div className="relative mt-4 mb-5">
            <label htmlFor={`${uid}-query`} className="sr-only">
              Search by name or alias
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-eyebrow"
              aria-hidden="true"
            />
            <input
              id={`${uid}-query`}
              type="search"
              value={filters.query}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, query: event.target.value }))
              }
              placeholder="Name or alias"
              className="h-[42px] w-full rounded-xl border border-input bg-paper-2 pl-9 pr-3 text-[14.5px] text-ink placeholder:text-eyebrow/85 focus:border-primary focus:bg-card focus:outline-none"
            />
          </div>

          <div className="space-y-5">
            {categories ? (
              <FacetGroup
                title="Category"
                facet="categories"
                options={categoryOptions}
                selected={filters.categories}
                counts={counts.categories}
                onToggle={toggle}
              />
            ) : null}
            <FacetGroup
              title="Legal status"
              facet="statuses"
              options={statusOptions}
              selected={filters.statuses}
              counts={counts.statuses}
              onToggle={toggle}
            />
            <FacetGroup
              title="Evidence grade"
              facet="grades"
              options={gradeOptions}
              selected={filters.grades}
              counts={counts.grades}
              onToggle={toggle}
            />
            <FacetGroup
              title="Compound class"
              facet="classes"
              options={classOptions}
              selected={filters.classes}
              counts={counts.classes}
              onToggle={toggle}
            />
          </div>
        </div>
      </aside>
      ) : null}

      <section aria-label={label} className="min-w-0">
        <h2 className="sr-only">{label}</h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            role="status"
            aria-live="polite"
            data-testid="peptide-index-count"
            className="font-mono text-[13px] tabular-nums text-eyebrow"
          >
            Showing <span className="font-medium text-ink">{visible.length}</span> of{" "}
            <span className="font-medium text-ink">{items.length}</span>{" "}
            {items.length === 1 ? "peptide" : "peptides"}
          </p>
          <div className="flex items-center gap-2.5">
            <label htmlFor={`${uid}-sort`} className="text-[13.5px] text-eyebrow">
              Sort by
            </label>
            <select
              id={`${uid}-sort`}
              value={filters.sort}
              onChange={(event) =>
                setFilters((prev) => ({
                  ...prev,
                  sort: event.target.value as CatalogSort,
                }))
              }
              className="h-[38px] rounded-xl border border-input bg-card px-3 text-[14px] text-ink focus:border-primary focus:outline-none"
            >
              {CATALOG_SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedCount > 0 ? (
          <ul aria-label="Active filters" className="mt-3.5 flex flex-wrap gap-2">
            {filters.query.trim() ? (
              <li>
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, query: "" }))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-primary/30 bg-secondary px-3 py-1.5 text-[13px] font-medium text-primary"
                >
                  &ldquo;{filters.query.trim()}&rdquo;
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only">Remove search</span>
                </button>
              </li>
            ) : null}
            {activeChips.map((chip) => (
              <li key={`${chip.facet}-${chip.value}`}>
                <button
                  type="button"
                  onClick={() => toggle(chip.facet, chip.value)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-primary/30 bg-secondary px-3 py-1.5 text-[13px] font-medium text-primary"
                >
                  {chip.text}
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only">Remove filter</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {visible.length > 0 ? (
          <div
            data-testid="peptide-index-grid"
            className={cn(
              "mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5",
              showFilters ? "xl:grid-cols-3" : "lg:grid-cols-3",
            )}
          >
            {visible.map((item) => (
              <CatalogCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="card-surface mt-5 space-y-3 p-8 text-center">
            <p className="font-serif text-[22px] text-ink">No matching peptides</p>
            <p className="mx-auto max-w-[46ch] text-[15px] text-body">
              Nothing matches this mix of filters. Remove one or clear them all.
            </p>
            <div className="pt-1">
              <button type="button" onClick={clearAll} className="btn btn-dark btn-sm">
                Clear filters
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
