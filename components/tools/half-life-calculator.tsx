"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  TIME_UNITS,
  TIME_UNIT_LABELS,
  attempt,
  bestTimeUnit,
  calculateClearance,
  clearanceMilestones,
  toHours,
  type TimeUnit,
} from "@/lib/calc";
import type { HalfLifeToolEntryDTO } from "@/lib/data/types";
import {
  formatCalcNumber,
  parseRawNumberInput,
} from "@/components/tools/calc-format";
import {
  BrowserPrivacyLine,
  CalcActionBar,
  InlineUnitSelector,
  InstrumentNumberField,
  PrintCardFooter,
  PrintCardHeader,
  SegmentedControl,
} from "@/components/tools/calc-primitives";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";

type Mode = "cited" | "custom";

const TIME_OPTIONS = TIME_UNITS.map((unit) => ({
  value: unit,
  label: TIME_UNIT_LABELS[unit],
}));

function formatDuration(hours: number): string {
  const { value, unit } = bestTimeUnit(hours);
  return `${formatCalcNumber(value, 3)} ${TIME_UNIT_LABELS[unit]}`;
}

function sourceHref(entry: HalfLifeToolEntryDTO): string | null {
  const { sourceUrl, pmid, doi } = entry.data;
  if (sourceUrl) return sourceUrl;
  if (pmid) return `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
  if (doi) return `https://doi.org/${doi}`;
  return null;
}

export interface HalfLifeCalculatorProps {
  entries: readonly HalfLifeToolEntryDTO[];
}

export function HalfLifeCalculator({ entries }: HalfLifeCalculatorProps) {
  const hasEntries = entries.length > 0;
  const [mode, setMode] = useState<Mode>(hasEntries ? "cited" : "custom");
  const [slug, setSlug] = useState<string>(entries[0]?.slug ?? "");
  const [customValue, setCustomValue] = useState("24");
  const [customUnit, setCustomUnit] = useState<TimeUnit>("hours");
  const [elapsedValue, setElapsedValue] = useState("3");
  const [elapsedUnit, setElapsedUnit] = useState<TimeUnit>("days");
  const [amountText, setAmountText] = useState("");

  const entry = entries.find((item) => item.slug === slug) ?? entries[0] ?? null;
  const citedActive = mode === "cited" && entry !== null;

  const customParsed = parseRawNumberInput(customValue);
  const elapsedParsed = parseRawNumberInput(elapsedValue);
  const amountParsed = parseRawNumberInput(amountText);

  const halfLifeOutcome = citedActive
    ? attempt(() => entry.data.hours)
    : customParsed.kind === "number"
      ? attempt(() =>
          toHours({ value: customParsed.value, unit: customUnit }, "halfLife"),
        )
      : null;
  const halfLifeHours =
    halfLifeOutcome && halfLifeOutcome.ok ? halfLifeOutcome.value : null;

  const outcome =
    halfLifeHours !== null && elapsedParsed.kind === "number"
      ? attempt(() =>
          calculateClearance({
            halfLifeHours,
            elapsed: { value: elapsedParsed.value, unit: elapsedUnit },
            amount:
              amountParsed.kind === "number" ? amountParsed.value : undefined,
          }),
        )
      : null;
  const result = outcome && outcome.ok ? outcome.value : null;
  const error =
    outcome && !outcome.ok
      ? outcome.error
      : halfLifeOutcome && !halfLifeOutcome.ok
        ? halfLifeOutcome.error
        : null;

  const milestones =
    halfLifeHours !== null && !error ? clearanceMilestones(halfLifeHours) : [];
  const href = citedActive ? sourceHref(entry) : null;

  function getCopyText(): string | null {
    if (!result) return null;
    const label = citedActive ? entry.name : "Custom half-life";
    return [
      `${label}: half-life ${formatDuration(result.halfLifeHours)}${citedActive ? ` (${entry.data.citation})` : ""}`,
      `After ${elapsedValue} ${TIME_UNIT_LABELS[elapsedUnit]}: ${formatCalcNumber(result.remainingPercent, 3)}% remains, ${formatCalcNumber(result.clearedPercent, 3)}% cleared`,
      "Assumes steady first-order elimination. Maths, not prescriptions.",
    ].join("\n");
  }

  function handleReset() {
    setMode(hasEntries ? "cited" : "custom");
    setSlug(entries[0]?.slug ?? "");
    setCustomValue("24");
    setCustomUnit("hours");
    setElapsedValue("3");
    setElapsedUnit("days");
    setAmountText("");
  }

  return (
    <section
      data-calculator-root="true"
      aria-label="Half-life and clearance instrument"
      className="print-card card-surface overflow-hidden p-4 sm:p-6"
    >
      <PrintCardHeader
        toolTitle="Half-life and Clearance Maths"
        subtitle="How much of a dose is left after a set time, from a published half-life"
      />

      <div className="print-only mb-4 rounded-lg border border-border bg-paper-2 p-3 font-mono text-[9.5pt] text-ink">
        {citedActive
          ? `${entry.name}, half-life ${formatDuration(entry.data.hours)}`
          : `Half-life ${customValue} ${TIME_UNIT_LABELS[customUnit]}`}{" "}
        · {elapsedValue} {TIME_UNIT_LABELS[elapsedUnit]} after the dose
      </div>

      <div className="print-card-grid grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,410px)_minmax(0,1fr)] lg:gap-8">
        {/* Inputs */}
        <div className="print-hide space-y-5">
          <div className="space-y-1.5">
            <span className="block text-[13.5px] font-medium text-ink">
              Half-life source
            </span>
            <SegmentedControl
              label="Half-life source"
              size="sm"
              value={mode}
              onChange={(next) => {
                if (next === "cited" && !hasEntries) return;
                setMode(next);
              }}
              options={[
                { value: "cited", label: "Cited peptide" },
                { value: "custom", label: "My own figure" },
              ]}
            />
          </div>

          {mode === "cited" && hasEntries ? (
            <div className="space-y-1.5">
              <label
                htmlFor="halflife-peptide"
                className="block text-[13.5px] font-medium text-ink"
              >
                Peptide
              </label>
              <select
                id="halflife-peptide"
                value={entry?.slug ?? ""}
                onChange={(event) => setSlug(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-card px-3 text-[14.5px] text-ink"
              >
                {entries.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name} ({formatDuration(item.data.hours)})
                  </option>
                ))}
              </select>
              <p className="text-[12.5px] leading-[1.45] text-eyebrow">
                Only peptides with a published half-life and a named source are
                listed.
              </p>
            </div>
          ) : (
            <InstrumentNumberField
              id="halflife-custom"
              label="Half-life"
              hint="From your own source"
              value={customValue}
              onChange={setCustomValue}
              placeholder="24"
              error={error?.field === "halfLife" ? error.message : undefined}
              unitSlot={
                <InlineUnitSelector
                  label="Half-life unit"
                  value={customUnit}
                  onChange={setCustomUnit}
                  options={TIME_OPTIONS}
                />
              }
            />
          )}

          <InstrumentNumberField
            id="halflife-elapsed"
            label="Time since the dose"
            value={elapsedValue}
            onChange={setElapsedValue}
            placeholder="3"
            error={
              error?.field === "elapsed" || error?.field === "timeUnit"
                ? error.message
                : undefined
            }
            unitSlot={
              <InlineUnitSelector
                label="Time unit"
                value={elapsedUnit}
                onChange={setElapsedUnit}
                options={TIME_OPTIONS}
              />
            }
          />

          <InstrumentNumberField
            id="halflife-amount"
            label="Starting amount (optional)"
            hint="Any one unit"
            value={amountText}
            onChange={setAmountText}
            placeholder="e.g. 250"
            error={error?.field === "amount" ? error.message : undefined}
          />
        </div>

        {/* Output */}
        <div className="print-card-result flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-paper-2/75 p-4 sm:p-5">
          <div className="space-y-4">
            {result ? (
              <div
                data-calc-result="half-life"
                className="rounded-xl border border-border bg-card p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="eyebrow text-primary">Still in the body</span>
                  <span className="rounded-md border border-border-subtle bg-paper-2 px-2 py-0.5 font-mono text-[12px] text-ink-2 tabular-nums">
                    {formatCalcNumber(result.halfLivesElapsed, 3)} half-lives
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <output
                    data-testid="halflife-remaining-output"
                    className="font-mono text-[40px] font-medium leading-none tracking-[-0.03em] text-ink tabular-nums sm:text-[48px]"
                  >
                    {formatCalcNumber(result.remainingPercent, 3)}
                  </output>
                  <span className="font-mono text-[18px] text-eyebrow">% left</span>
                </div>

                <div
                  role="img"
                  aria-label={`${formatCalcNumber(result.remainingPercent, 1)} percent remains, ${formatCalcNumber(result.clearedPercent, 1)} percent cleared`}
                  className="mt-4 h-2.5 w-full overflow-hidden rounded-full border border-border-subtle bg-paper-2"
                >
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${Math.min(100, result.remainingPercent)}%` }}
                  />
                </div>

                <p className="mt-3 font-mono text-[13.5px] text-eyebrow tabular-nums">
                  {formatCalcNumber(result.clearedPercent, 3)}% cleared after{" "}
                  {formatDuration(result.elapsedHours)}
                </p>

                {result.remainingAmount !== null &&
                result.clearedAmount !== null ? (
                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border-subtle pt-3.5">
                    <div>
                      <dt className="font-mono text-[11.5px] uppercase tracking-[0.1em] text-eyebrow">
                        Remaining amount
                      </dt>
                      <dd
                        data-testid="halflife-remaining-amount"
                        className="mt-1 font-mono text-[18px] font-medium text-ink tabular-nums"
                      >
                        {formatCalcNumber(result.remainingAmount, 4)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[11.5px] uppercase tracking-[0.1em] text-eyebrow">
                        Cleared amount
                      </dt>
                      <dd className="mt-1 font-mono text-[18px] font-medium text-ink tabular-nums">
                        {formatCalcNumber(result.clearedAmount, 4)}
                      </dd>
                    </div>
                  </dl>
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
                Enter a half-life and the time since the dose to see how much is
                left.
              </div>
            )}

            {citedActive ? (
              <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="eyebrow text-eyebrow">Cited half-life</p>
                  <LegalStatusBadge status={entry.legalStatus} size="sm" />
                </div>
                <p className="text-[14.5px] leading-[1.55] text-ink">
                  {entry.name}:{" "}
                  <span className="font-mono tabular-nums">
                    {formatDuration(entry.data.hours)}
                  </span>
                </p>
                <p className="text-[13px] leading-[1.5] text-body">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                    >
                      <span>{entry.data.citation}</span>
                      <ExternalLink
                        className="h-3 w-3 shrink-0 self-center"
                        aria-hidden="true"
                      />
                    </a>
                  ) : (
                    entry.data.citation
                  )}
                </p>
                {entry.data.notes ? (
                  <p className="text-[13px] leading-[1.5] text-body">
                    {entry.data.notes}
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

      {milestones.length > 0 ? (
        <div className="print-hide mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card-surface overflow-x-auto">
            <table className="w-full border-collapse text-left text-[14px]">
              <caption className="px-4 pt-3.5 pb-1 text-left text-[13px] font-medium text-ink">
                After whole half-lives
              </caption>
              <thead>
                <tr className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Half-lives
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Time
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Left
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {milestones.map((row) => (
                  <tr key={row.halfLives}>
                    <th
                      scope="row"
                      className="px-4 py-2.5 font-mono font-medium text-ink tabular-nums"
                    >
                      {row.halfLives}
                    </th>
                    <td className="px-4 py-2.5 font-mono text-ink-2 tabular-nums">
                      {formatDuration(row.hours)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-ink-2 tabular-nums">
                      {formatCalcNumber(row.remainingPercent, 3)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result ? (
            <div className="card-surface overflow-x-auto">
              <table className="w-full border-collapse text-left text-[14px]">
                <caption className="px-4 pt-3.5 pb-1 text-left text-[13px] font-medium text-ink">
                  Time until a share is cleared
                </caption>
                <thead>
                  <tr className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Cleared
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Time
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Half-lives
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {result.targets.map((target) => (
                    <tr key={target.clearedPercent}>
                      <th
                        scope="row"
                        className="px-4 py-2.5 font-mono font-medium text-ink tabular-nums"
                      >
                        {target.clearedPercent}%
                      </th>
                      <td className="px-4 py-2.5 font-mono text-ink-2 tabular-nums">
                        {formatDuration(target.hours)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-ink-2 tabular-nums">
                        {formatCalcNumber(target.halfLives, 3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}

      <BrowserPrivacyLine className="mt-5" />
      <PrintCardFooter />
    </section>
  );
}
