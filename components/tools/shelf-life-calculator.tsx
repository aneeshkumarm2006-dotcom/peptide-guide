"use client";

import { useState } from "react";
import { ExternalLink, Info } from "lucide-react";
import {
  attempt,
  calculateShelfLife,
  lastUsableDate,
  type ShelfLifeStatus,
} from "@/lib/calc";
import type { ShelfLifeToolEntryDTO } from "@/lib/data/types";
import {
  formatCalcNumber,
  formatIsoDate,
  parseRawNumberInput,
} from "@/components/tools/calc-format";
import {
  BrowserPrivacyLine,
  CalcActionBar,
  InstrumentNumberField,
  PrintCardFooter,
  PrintCardHeader,
  SegmentedControl,
} from "@/components/tools/calc-primitives";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { cn } from "@/lib/utils";

type Mode = "cited" | "custom";

const STATUS_COPY: Readonly<
  Record<ShelfLifeStatus, { label: string; tone: string }>
> = {
  ok: {
    label: "Inside the cited limit",
    tone: "border-status-compoundable-border bg-status-compoundable-bg text-status-compoundable-fg",
  },
  "last-day": {
    label: "Last day inside the limit",
    tone: "border-status-research-border bg-status-research-bg text-status-research-fg",
  },
  expired: {
    label: "Past the cited limit",
    tone: "border-status-restricted-border bg-status-restricted-bg text-status-restricted-fg",
  },
};

export interface ShelfLifeCalculatorProps {
  entries: readonly ShelfLifeToolEntryDTO[];
}

export function ShelfLifeCalculator({ entries }: ShelfLifeCalculatorProps) {
  const hasEntries = entries.length > 0;
  const [mode, setMode] = useState<Mode>(hasEntries ? "cited" : "custom");
  const [slug, setSlug] = useState<string>(entries[0]?.slug ?? "");
  const [limitIndex, setLimitIndex] = useState(0);
  const [customDays, setCustomDays] = useState("28");
  const [daysSinceText, setDaysSinceText] = useState("10");
  const [mixedOn, setMixedOn] = useState("");

  const entry = entries.find((item) => item.slug === slug) ?? entries[0] ?? null;
  const limit = entry ? (entry.limits[limitIndex] ?? entry.limits[0] ?? null) : null;
  const citedActive = mode === "cited" && entry !== null && limit !== null;

  const customParsed = parseRawNumberInput(customDays);
  const sinceParsed = parseRawNumberInput(daysSinceText);

  const shelfLifeDays = citedActive
    ? limit.days
    : customParsed.kind === "number"
      ? customParsed.value
      : null;

  const outcome =
    shelfLifeDays !== null && sinceParsed.kind === "number"
      ? attempt(() =>
          calculateShelfLife({
            shelfLifeDays,
            daysSinceMixed: sinceParsed.value,
          }),
        )
      : null;
  const result = outcome && outcome.ok ? outcome.value : null;
  const error = outcome && !outcome.ok ? outcome.error : null;

  const useBy =
    mixedOn !== "" && shelfLifeDays !== null
      ? attempt(() => lastUsableDate(mixedOn, shelfLifeDays))
      : null;
  const useByIso = useBy && useBy.ok ? useBy.value : null;

  const sourceLink = citedActive
    ? (limit.sourceUrl ??
      (limit.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${limit.pmid}/` : null) ??
      (limit.doi ? `https://doi.org/${limit.doi}` : null))
    : null;

  function getCopyText(): string | null {
    if (!result) return null;
    const source = citedActive
      ? `${entry.name}, ${limit.condition}, ${formatCalcNumber(limit.days, 2)} days (${limit.citation})`
      : `Own limit of ${formatCalcNumber(result.shelfLifeDays, 2)} days`;
    return [
      source,
      `${formatCalcNumber(result.daysSinceMixed, 0)} days since mixing: ${
        result.status === "expired"
          ? `${formatCalcNumber(result.daysOver, 2)} days past the limit`
          : `${formatCalcNumber(result.daysLeft, 2)} days left`
      }`,
      useByIso ? `Last day inside the limit: ${formatIsoDate(useByIso)}` : "",
      "Maths, not prescriptions. The limit is a cited figure, not advice.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  function handleReset() {
    setMode(hasEntries ? "cited" : "custom");
    setSlug(entries[0]?.slug ?? "");
    setLimitIndex(0);
    setCustomDays("28");
    setDaysSinceText("10");
    setMixedOn("");
  }

  return (
    <section
      data-calculator-root="true"
      aria-label="Shelf-life instrument"
      className="print-card card-surface overflow-hidden p-4 sm:p-6"
    >
      <PrintCardHeader
        toolTitle="Days Left After Mixing"
        subtitle="Days remaining inside a cited storage limit"
      />

      <div className="print-only mb-4 rounded-lg border border-border bg-paper-2 p-3 font-mono text-[9.5pt] text-ink">
        {citedActive
          ? `${entry.name}, ${limit.condition}, ${limit.days} days`
          : `Own limit ${customDays} days`}{" "}
        · {daysSinceText} days since mixing
      </div>

      <div className="print-card-grid grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,410px)_minmax(0,1fr)] lg:gap-8">
        {/* Inputs */}
        <div className="print-hide space-y-5">
          <div className="space-y-1.5">
            <span className="block text-[13.5px] font-medium text-ink">
              Storage limit source
            </span>
            <SegmentedControl
              label="Storage limit source"
              size="sm"
              value={mode}
              onChange={(next) => {
                if (next === "cited" && !hasEntries) return;
                setMode(next);
              }}
              options={[
                { value: "cited", label: "Cited peptide" },
                { value: "custom", label: "My own limit" },
              ]}
            />
          </div>

          {mode === "cited" && hasEntries ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="shelf-peptide"
                  className="block text-[13.5px] font-medium text-ink"
                >
                  Peptide
                </label>
                <select
                  id="shelf-peptide"
                  value={entry?.slug ?? ""}
                  onChange={(event) => {
                    setSlug(event.target.value);
                    setLimitIndex(0);
                  }}
                  className="h-11 w-full rounded-lg border border-input bg-card px-3 text-[14.5px] text-ink"
                >
                  {entries.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              {entry && entry.limits.length > 1 ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="shelf-condition"
                    className="block text-[13.5px] font-medium text-ink"
                  >
                    Storage condition
                  </label>
                  <select
                    id="shelf-condition"
                    value={limitIndex}
                    onChange={(event) =>
                      setLimitIndex(Number(event.target.value))
                    }
                    className="h-11 w-full rounded-lg border border-input bg-card px-3 text-[14.5px] text-ink"
                  >
                    {entry.limits.map((item, index) => (
                      <option key={item.condition} value={index}>
                        {item.condition} ({formatCalcNumber(item.days, 2)} days)
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <p className="text-[12.5px] leading-[1.45] text-eyebrow">
                Only peptides with a cited storage limit are listed. For any
                other peptide the site has no cited figure, so it gives none.
                Use &quot;My own limit&quot; with the figure on your product
                label or source.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <InstrumentNumberField
                id="shelf-custom"
                label="Storage limit"
                hint="From your own source"
                value={customDays}
                onChange={setCustomDays}
                unitLabel="days"
                placeholder="28"
                error={error?.field === "shelfLife" ? error.message : undefined}
              />
              {!hasEntries ? (
                <p className="flex items-start gap-2 rounded-xl border border-border bg-paper-2 p-3 text-[13px] leading-[1.5] text-body">
                  <Info
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    No peptide has a cited storage limit on this site yet, so
                    the tool offers no figure of its own. Enter the limit from
                    your product label or from a source you trust.
                  </span>
                </p>
              ) : null}
            </div>
          )}

          <InstrumentNumberField
            id="shelf-days-since"
            label="Days since mixing"
            hint="Whole days"
            value={daysSinceText}
            onChange={setDaysSinceText}
            unitLabel="days"
            placeholder="10"
            error={error?.field === "daysSince" ? error.message : undefined}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="shelf-mixed-on"
              className="flex items-baseline justify-between gap-2 text-[13.5px] font-medium text-ink"
            >
              <span>Date mixed (optional)</span>
              <span className="text-[12px] font-normal text-eyebrow">
                Shows the last day inside the limit
              </span>
            </label>
            <input
              id="shelf-mixed-on"
              type="date"
              value={mixedOn}
              onChange={(event) => setMixedOn(event.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-card px-3.5 font-mono text-[15px] text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        {/* Output */}
        <div className="print-card-result flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-paper-2/75 p-4 sm:p-5">
          <div className="space-y-4">
            {result ? (
              <div
                data-calc-result="shelf-life"
                className="rounded-xl border border-border bg-card p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="eyebrow text-primary">
                    {result.status === "expired" ? "Days past the limit" : "Days left"}
                  </span>
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 font-mono text-[11.5px] font-medium",
                      STATUS_COPY[result.status].tone,
                    )}
                  >
                    {STATUS_COPY[result.status].label}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <output
                    data-testid="shelf-days-output"
                    className="font-mono text-[40px] font-medium leading-none tracking-[-0.03em] text-ink tabular-nums sm:text-[48px]"
                  >
                    {formatCalcNumber(
                      result.status === "expired" ? result.daysOver : result.daysLeft,
                      2,
                    )}
                  </output>
                  <span className="font-mono text-[18px] text-eyebrow">days</span>
                </div>

                <div
                  role="img"
                  aria-label={`${formatCalcNumber(result.percentUsed, 1)} percent of the limit used`}
                  className="mt-4 h-2.5 w-full overflow-hidden rounded-full border border-border-subtle bg-paper-2"
                >
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${result.percentUsed}%` }}
                  />
                </div>

                <p className="mt-3 font-mono text-[13.5px] text-eyebrow tabular-nums">
                  Day {formatCalcNumber(result.daysSinceMixed, 0)} of a{" "}
                  {formatCalcNumber(result.shelfLifeDays, 2)}-day limit (
                  {formatCalcNumber(result.percentUsed, 1)}% used)
                </p>

                {useByIso ? (
                  <p
                    data-testid="shelf-use-by"
                    className="mt-3 border-t border-border-subtle pt-3 text-[14px] text-ink"
                  >
                    Last day inside the limit:{" "}
                    <span className="font-mono font-medium tabular-nums">
                      {formatIsoDate(useByIso)}
                    </span>
                  </p>
                ) : null}
              </div>
            ) : error ? (
              <div
                role="alert"
                className="rounded-xl border border-status-restricted-border bg-status-restricted-bg p-4 text-[14.5px] text-status-restricted-fg"
              >
                {error.message}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card p-5 text-[14.5px] text-eyebrow">
                Enter a storage limit and the days since mixing to see how many
                days are left.
              </div>
            )}

            {citedActive ? (
              <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="eyebrow text-eyebrow">Cited storage limit</p>
                  <LegalStatusBadge status={entry.legalStatus} size="sm" />
                </div>
                <p className="text-[14.5px] leading-[1.55] text-ink">
                  {entry.name}, {limit.condition}:{" "}
                  <span className="font-mono tabular-nums">
                    {formatCalcNumber(limit.days, 2)} days
                  </span>
                </p>
                <p className="text-[13px] leading-[1.5] text-body">
                  {sourceLink ? (
                    <a
                      href={sourceLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                    >
                      <span>{limit.citation}</span>
                      <ExternalLink
                        className="h-3 w-3 shrink-0 self-center"
                        aria-hidden="true"
                      />
                    </a>
                  ) : (
                    limit.citation
                  )}
                </p>
                {limit.notes ? (
                  <p className="text-[13px] leading-[1.5] text-body">
                    {limit.notes}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <CalcActionBar
            showLink={false}
            getCopyText={getCopyText}
            onReset={handleReset}
            disableCopy={!result}
          />
        </div>
      </div>

      <BrowserPrivacyLine className="mt-5" />
      <PrintCardFooter />
    </section>
  );
}
