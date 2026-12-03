"use client";

import { useId, useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import {
  EVIDENCE_GRADES as EVIDENCE_GRADE_META,
  type EvidenceGrade,
} from "@/components/site/evidence-grade-badge";
import {
  LEGAL_STATUS_CONFIG,
  type LegalStatus,
} from "@/components/site/legal-status-badge";
import { PeptideCard } from "@/components/site/peptide-card";
import type { PeptideSummaryDTO } from "@/lib/data/types";
import {
  ALPHABET_LETTERS,
  DEFAULT_PEPTIDE_FILTERS,
  filterPeptides,
  groupPeptidesAlphabetically,
  hasActivePeptideFilters,
  type PeptideFilterState,
} from "@/lib/peptides/filters";
import { EVIDENCE_GRADES, LEGAL_STATUSES } from "@/lib/schemas/constants";

export interface PeptideIndexClientProps {
  peptides: readonly PeptideSummaryDTO[];
  categories: readonly string[];
}

/**
 * Small client filter island over server-rendered peptide data for `/peptides`.
 * Filters by category, D6 evidence grade, D7 legal status, and quick text match,
 * then groups visible cards into an A–Z index with anchor jump links.
 */
export function PeptideIndexClient({
  peptides,
  categories,
}: PeptideIndexClientProps) {
  const uid = useId();
  const [filters, setFilters] = useState<PeptideFilterState>(
    DEFAULT_PEPTIDE_FILTERS,
  );

  const filteredPeptides = useMemo(
    () => filterPeptides(peptides, filters),
    [peptides, filters],
  );

  const groups = useMemo(
    () => groupPeptidesAlphabetically(filteredPeptides),
    [filteredPeptides],
  );

  const availableLetters = useMemo(
    () => new Set(groups.map((group) => group.letter)),
    [groups],
  );

  const hasNonAlphaGroup = availableLetters.has("#");
  const isFiltered = hasActivePeptideFilters(filters);

  function resetFilters() {
    setFilters(DEFAULT_PEPTIDE_FILTERS);
  }

  return (
    <div className="space-y-8">
      {/* Filter toolbar */}
      <section
        aria-label="Filter peptide index"
        className="card-surface p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          {/* Quick name / alias search */}
          <div>
            <label
              htmlFor={`${uid}-query`}
              className="eyebrow block text-eyebrow"
            >
              Quick filter
            </label>
            <div className="relative mt-2">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-eyebrow"
                aria-hidden="true"
              />
              <input
                id={`${uid}-query`}
                type="search"
                value={filters.query}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, query: event.target.value }))
                }
                placeholder="Filter by name, alias, or class…"
                className="h-[42px] w-full rounded-xl border border-input bg-paper-2 pl-10 pr-3.5 text-[14.5px] text-ink placeholder:text-eyebrow/85 focus:border-primary focus:bg-card focus:outline-none"
              />
            </div>
          </div>

          {/* Category dropdown */}
          <div>
            <label
              htmlFor={`${uid}-category`}
              className="eyebrow block text-eyebrow"
            >
              Category
            </label>
            <select
              id={`${uid}-category`}
              value={filters.category}
              onChange={(event) =>
                setFilters((prev) => ({
                  ...prev,
                  category: event.target.value,
                }))
              }
              className="mt-2 h-[42px] w-full rounded-xl border border-input bg-paper-2 px-3.5 text-[14.5px] text-ink focus:border-primary focus:bg-card focus:outline-none"
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Evidence grade + Legal status pill groups */}
        <div className="grid grid-cols-1 gap-5 border-t border-border-subtle pt-4 lg:grid-cols-2">
          <div>
            <p className="eyebrow text-eyebrow">Evidence grade</p>
            <div
              role="group"
              aria-label="Filter by evidence grade"
              className="mt-2.5 flex flex-wrap gap-1.5"
            >
              <button
                type="button"
                aria-pressed={filters.evidenceGrade === "all"}
                onClick={() =>
                  setFilters((prev) => ({ ...prev, evidenceGrade: "all" }))
                }
                className="pill py-1.5 px-3 text-[13px]"
              >
                All grades
              </button>
              {EVIDENCE_GRADES.map((grade: EvidenceGrade) => (
                <button
                  key={grade}
                  type="button"
                  aria-pressed={filters.evidenceGrade === grade}
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, evidenceGrade: grade }))
                  }
                  title={`Grade ${grade}: ${EVIDENCE_GRADE_META[grade].rungTitle}`}
                  className="pill py-1.5 px-3 text-[13px]"
                >
                  Grade {grade}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="eyebrow text-eyebrow">Legal status</p>
            <div
              role="group"
              aria-label="Filter by legal status"
              className="mt-2.5 flex flex-wrap gap-1.5"
            >
              <button
                type="button"
                aria-pressed={filters.legalStatus === "all"}
                onClick={() =>
                  setFilters((prev) => ({ ...prev, legalStatus: "all" }))
                }
                className="pill py-1.5 px-3 text-[13px]"
              >
                All statuses
              </button>
              {LEGAL_STATUSES.map((status: LegalStatus) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={filters.legalStatus === status}
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, legalStatus: status }))
                  }
                  className="pill py-1.5 px-3 text-[13px]"
                >
                  {LEGAL_STATUS_CONFIG[status].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Result summary + Reset button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <p
            role="status"
            aria-live="polite"
            data-testid="peptide-index-count"
            className="font-mono text-[13px] text-eyebrow tabular-nums"
          >
            Showing{" "}
            <span className="font-medium text-ink">
              {filteredPeptides.length}
            </span>{" "}
            of <span className="font-medium text-ink">{peptides.length}</span>{" "}
            {peptides.length === 1 ? "compound" : "compounds"}
          </p>

          {isFiltered ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-paper-2 px-3.5 py-1.5 text-[13px] font-medium text-primary transition-colors hover:border-primary/40 hover:text-primary-hover"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset filters
            </button>
          ) : null}
        </div>
      </section>

      {/* A–Z jump strip */}
      <nav
        aria-label="Jump to letter"
        className="flex flex-wrap items-center gap-1 rounded-2xl border border-border bg-card px-3.5 py-2.5"
      >
        {ALPHABET_LETTERS.map((letter) => {
          const active = availableLetters.has(letter);
          if (active) {
            return (
              <a
                key={letter}
                href={`#letter-${letter}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg font-mono text-[13px] font-medium text-primary transition-colors hover:bg-secondary hover:text-primary-hover"
              >
                {letter}
              </a>
            );
          }
          return (
            <span
              key={letter}
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg font-mono text-[13px] text-eyebrow/45 select-none"
            >
              {letter}
            </span>
          );
        })}
        {hasNonAlphaGroup ? (
          <a
            href="#letter-other"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg font-mono text-[13px] font-medium text-primary transition-colors hover:bg-secondary hover:text-primary-hover"
          >
            #
          </a>
        ) : null}
      </nav>

      {/* Grouped A–Z peptide cards */}
      {groups.length > 0 ? (
        <div className="space-y-10" data-testid="peptide-index-groups">
          {groups.map((group) => {
            const anchorId =
              group.letter === "#" ? "letter-other" : `letter-${group.letter}`;
            const headingId = `${anchorId}-heading`;

            return (
              <section
                key={group.letter}
                id={anchorId}
                aria-labelledby={headingId}
                className="scroll-mt-24 space-y-4"
              >
                <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2.5">
                  <h2
                    id={headingId}
                    className="font-serif text-[30px] font-normal leading-none tracking-[-0.02em] text-ink"
                  >
                    {group.letter}
                  </h2>
                  <span className="font-mono text-[12px] text-eyebrow tabular-nums">
                    {group.items.length}{" "}
                    {group.items.length === 1 ? "entry" : "entries"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
                  {group.items.map((peptide) => (
                    <PeptideCard
                      key={peptide.id}
                      name={peptide.name}
                      slug={peptide.slug}
                      category={peptide.category}
                      summary={peptide.summary}
                      legalStatus={peptide.legalStatus}
                      evidenceGrade={peptide.evidenceGrade}
                      isPeptide={peptide.isPeptide}
                      route={peptide.routes[0]}
                      halfLife={peptide.halfLife}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="card-surface p-8 text-center space-y-3">
          <p className="font-serif text-[22px] text-ink">
            No matching compounds
          </p>
          <p className="mx-auto max-w-[46ch] text-[15px] text-body">
            No published profiles match your current filter combination. Clear
            one or more filters to view the full A–Z index.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={resetFilters}
              className="btn btn-dark btn-sm"
            >
              Reset all filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
