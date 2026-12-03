"use client";

import { useMemo, useState } from "react";
import { ExternalLink, X } from "lucide-react";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import {
  MAX_SELECTED,
  MIN_SELECTED,
  SEVERITY_LABEL,
  checkPairs,
  citationPmids,
  otherEntries,
  type CheckerInteraction,
  type CheckerPeptide,
} from "@/lib/interactions/checker";
import { cn } from "@/lib/utils";

const SEVERITY_CLASS: Readonly<Record<CheckerInteraction["severity"], string>> = {
  avoid:
    "border-status-restricted-border bg-status-restricted-bg text-status-restricted-fg",
  caution:
    "border-status-research-border bg-status-research-bg text-status-research-fg",
  monitor:
    "border-status-compoundable-border bg-status-compoundable-bg text-status-compoundable-fg",
};

function SeverityBadge({
  severity,
}: {
  severity: CheckerInteraction["severity"];
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium",
        SEVERITY_CLASS[severity],
      )}
    >
      {SEVERITY_LABEL[severity]}
    </span>
  );
}

function Citation({ citation }: { citation: string }) {
  const pmids = citationPmids(citation);
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-[12px] text-eyebrow">
      <span>Source: {citation}</span>
      {pmids.map((pmid) => (
        <a
          key={pmid}
          href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-primary hover:text-primary-hover hover:underline underline-offset-3"
        >
          PubMed {pmid}
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      ))}
    </p>
  );
}

function EntryRow({
  interaction,
  lead,
}: {
  interaction: CheckerInteraction;
  lead?: string;
}) {
  return (
    <div className="space-y-1.5 p-4 sm:p-5">
      {lead ? (
        <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
          {lead}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[15.5px] font-medium text-ink">
          {interaction.substance}
        </p>
        <SeverityBadge severity={interaction.severity} />
      </div>
      <p className="prose-measure text-[14.5px] leading-[1.58] text-body">
        {interaction.mechanism}
      </p>
      <Citation citation={interaction.citation} />
    </div>
  );
}

export interface InteractionCheckerProps {
  peptides: readonly CheckerPeptide[];
}

export function InteractionChecker({ peptides }: InteractionCheckerProps) {
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  const bySlug = useMemo(
    () => new Map(peptides.map((peptide) => [peptide.slug, peptide])),
    [peptides],
  );

  const selected = selectedSlugs
    .map((slug) => bySlug.get(slug))
    .filter((peptide): peptide is CheckerPeptide => peptide !== undefined);
  const atLimit = selected.length >= MAX_SELECTED;
  const ready = selected.length >= MIN_SELECTED;

  const visible = peptides.filter((peptide) =>
    peptide.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const pairs = useMemo(() => (ready ? checkPairs(selected) : []), [ready, selected]);
  const pairsWithHits = pairs.filter((pair) => pair.hits.length > 0).length;

  function toggle(slug: string) {
    setSelectedSlugs((current) => {
      if (current.includes(slug)) return current.filter((item) => item !== slug);
      if (current.length >= MAX_SELECTED) return current;
      return [...current, slug];
    });
  }

  return (
    <div className="space-y-8">
      <fieldset className="card-surface p-5 sm:p-6">
        <legend className="sr-only">
          Choose between {MIN_SELECTED} and {MAX_SELECTED} peptides
        </legend>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Step 1</p>
            <h2 className="heading-section mt-1.5">
              Choose {MIN_SELECTED} to {MAX_SELECTED} peptides
            </h2>
          </div>
          <p
            className="font-mono text-[12.5px] text-eyebrow tabular-nums"
            aria-live="polite"
          >
            {selected.length} of {MAX_SELECTED} chosen
          </p>
        </div>

        {selected.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Chosen peptides">
            {selected.map((peptide) => (
              <li key={peptide.slug}>
                <button
                  type="button"
                  onClick={() => toggle(peptide.slug)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-secondary px-3 py-1 text-[13.5px] font-medium text-ink transition-colors hover:border-primary hover:text-primary"
                >
                  <span>{peptide.name}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only">Remove {peptide.name}</span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => setSelectedSlugs([])}
                className="px-2 py-1 text-[13.5px] font-medium text-primary underline underline-offset-3 hover:text-primary-hover"
              >
                Clear all
              </button>
            </li>
          </ul>
        ) : null}

        <div className="mt-4">
          <label
            htmlFor="interaction-filter"
            className="text-[13.5px] font-medium text-ink"
          >
            Filter the list
          </label>
          <input
            id="interaction-filter"
            type="search"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Start typing a name"
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3.5 text-[16px] text-ink placeholder:text-eyebrow/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <ul className="mt-4 grid max-h-[22rem] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((peptide) => {
            const checked = selectedSlugs.includes(peptide.slug);
            const disabled = !checked && atLimit;
            return (
              <li key={peptide.slug}>
                <label
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[14.5px] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                    checked
                      ? "border-primary/50 bg-secondary text-ink"
                      : "border-border bg-card text-ink hover:border-primary/30",
                    disabled && "cursor-not-allowed opacity-50 hover:border-border",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggle(peptide.slug)}
                      className="h-4 w-4 shrink-0 accent-primary"
                    />
                    <span className="truncate font-medium">{peptide.name}</span>
                  </span>
                  <LegalStatusBadge status={peptide.legalStatus} size="sm" />
                </label>
              </li>
            );
          })}
          {visible.length === 0 ? (
            <li className="text-[14px] text-eyebrow">
              No peptide matches that name.
            </li>
          ) : null}
        </ul>
      </fieldset>

      <section aria-labelledby="interaction-results-heading" className="space-y-5">
        <div>
          <p className="eyebrow">Step 2</p>
          <h2 id="interaction-results-heading" className="heading-section mt-1.5">
            What the records say
          </h2>
        </div>

        {!ready ? (
          <div className="card-surface p-5 text-[15px] leading-[1.6] text-body">
            Choose at least {MIN_SELECTED} peptides above. Each pair is checked
            against the cited interaction notes stored with the peptides.
          </div>
        ) : (
          <>
            <p
              className="prose-measure text-[15px] leading-[1.62] text-body"
              aria-live="polite"
            >
              {pairsWithHits === 0
                ? "None of the pairs below has a documented, cited interaction."
                : `${pairsWithHits} of ${pairs.length} ${pairs.length === 1 ? "pair has" : "pairs have"} a documented, cited interaction.`}{" "}
              A pair with nothing documented is not shown as safe. It means no
              source we hold links the two.
            </p>

            <div className="space-y-4">
              {pairs.map((pair) => (
                <article
                  key={`${pair.a.slug}-${pair.b.slug}`}
                  className="card-surface overflow-hidden"
                >
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-paper-2 px-4 py-3 sm:px-5">
                    <h3 className="font-serif text-[20px] leading-[1.25] text-ink">
                      {pair.a.name} + {pair.b.name}
                    </h3>
                    {pair.hits.length > 0 ? (
                      <SeverityBadge severity={pair.hits[0]!.interaction.severity} />
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 font-mono text-[11px] font-medium text-eyebrow">
                        Nothing documented
                      </span>
                    )}
                  </header>

                  {pair.hits.length > 0 ? (
                    <div className="divide-y divide-border-subtle">
                      {pair.hits.map((hit, index) => {
                        const owner = hit.ownerSlug === pair.a.slug ? pair.a : pair.b;
                        return (
                          <EntryRow
                            key={`${hit.ownerSlug}-${hit.interaction.substance}-${index}`}
                            interaction={hit.interaction}
                            lead={`From the ${owner.name} record`}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <p className="prose-measure p-4 text-[14.5px] leading-[1.6] text-body sm:p-5">
                      No cited source in our records links {pair.a.name} and{" "}
                      {pair.b.name}. That does not make the pair safe. Nobody
                      may have studied it, or the question may be listed under
                      a drug class rather than by name. Ask a pharmacist before
                      combining anything.
                    </p>
                  )}
                </article>
              ))}
            </div>

            <div className="space-y-3">
              <h3 className="heading-sub">Other cited notes for each peptide</h3>
              <div className="space-y-2.5">
                {selected.map((peptide) => {
                  const rest = otherEntries(peptide, pairs);
                  return (
                    <details
                      key={peptide.slug}
                      className="card-surface group overflow-hidden"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[15px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-5">
                        <span>{peptide.name}</span>
                        <span className="font-mono text-[12.5px] font-normal text-eyebrow tabular-nums">
                          {rest.length} {rest.length === 1 ? "note" : "notes"}
                        </span>
                      </summary>
                      {rest.length > 0 ? (
                        <div className="divide-y divide-border-subtle border-t border-border-subtle">
                          {rest.map((row, index) => (
                            <EntryRow
                              key={`${row.substance}-${index}`}
                              interaction={row}
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="border-t border-border-subtle p-4 text-[14.5px] leading-[1.6] text-body sm:p-5">
                          No other cited interaction notes are on file for{" "}
                          {peptide.name}.
                        </p>
                      )}
                    </details>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
