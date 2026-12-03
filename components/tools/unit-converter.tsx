"use client";

import { useState } from "react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { ArrowLeftRight, ExternalLink, Info } from "lucide-react";
import {
  AMOUNT_UNITS,
  AMOUNT_UNIT_LABELS,
  IU_SUBSTANCES,
  IU_SUBSTANCE_IDS,
  attempt,
  convertUnits,
  parseConverterState,
  serializeConverterState,
  toQueryString,
  type AmountUnit,
  type IuSubstanceId,
} from "@/lib/calc";
import {
  buildConverterCopyText,
  formatCalcNumber,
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

const STARTER = {
  value: "250",
  from: "mcg" as AmountUnit,
  to: "mg" as AmountUnit,
};

const converterQueryParsers = {
  v: parseAsString,
  from: parseAsStringLiteral(AMOUNT_UNITS),
  to: parseAsStringLiteral(AMOUNT_UNITS),
  sub: parseAsStringLiteral(IU_SUBSTANCE_IDS),
};

const QUERY_OPTIONS = {
  history: "replace" as const,
  shallow: true,
  clearOnDefault: true,
};

function isPositiveCompleteNumber(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith(".")) return false;
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0;
}

export function UnitConverter() {
  const [query, setQuery] = useQueryStates(
    converterQueryParsers,
    QUERY_OPTIONS,
  );
  const [draftValue, setDraftValue] = useState<string | null>(null);

  const parsed = parseConverterState({
    v: query.v ?? undefined,
    from: query.from ?? undefined,
    to: query.to ?? undefined,
    sub: query.sub ?? undefined,
  });

  const urlValueText =
    parsed.state.value !== undefined
      ? String(parsed.state.value)
      : STARTER.value;
  const fromUnit: AmountUnit = query.from ?? STARTER.from;
  const toUnit: AmountUnit = query.to ?? STARTER.to;
  const substance: IuSubstanceId | undefined = parsed.state.substance;

  const valueText = draftValue !== null ? draftValue : urlValueText;
  const involvesIu = fromUnit === "iu" || toUnit === "iu";

  function commitQuery(overrides: {
    v?: string;
    from?: AmountUnit;
    to?: AmountUnit;
    sub?: IuSubstanceId | null;
  }) {
    const nextV = overrides.v ?? valueText;
    const nextFrom = overrides.from ?? fromUnit;
    const nextTo = overrides.to ?? toUnit;
    const nextSub =
      overrides.sub !== undefined ? overrides.sub : (substance ?? null);

    const num = Number(nextV.trim());
    const serialized = serializeConverterState({
      value: Number.isFinite(num) && num > 0 ? num : undefined,
      from: nextFrom,
      to: nextTo,
      substance: nextSub ?? undefined,
    });

    void setQuery({
      v: serialized.v ?? null,
      from: (serialized.from as AmountUnit | undefined) ?? null,
      to: (serialized.to as AmountUnit | undefined) ?? null,
      sub: (serialized.sub as IuSubstanceId | undefined) ?? null,
    });
  }

  function handleSwap() {
    setDraftValue(null);
    commitQuery({ from: toUnit, to: fromUnit });
  }

  function handleReset() {
    setDraftValue(null);
    void setQuery({
      v: null,
      from: null,
      to: null,
      sub: null,
    });
  }

  const parsedValue = parseRawNumberInput(valueText);
  const outcome =
    parsedValue.kind === "number"
      ? attempt(() =>
          convertUnits({
            value: parsedValue.value,
            from: fromUnit,
            to: toUnit,
            substance: involvesIu ? substance : undefined,
          }),
        )
      : null;

  const result = outcome && outcome.ok ? outcome.value : null;
  const error = outcome && !outcome.ok ? outcome.error : null;

  const activeSubstanceInfo =
    involvesIu && (substance ?? "other")
      ? IU_SUBSTANCES[substance ?? "other"]
      : null;

  function buildCurrentShareUrl(): string {
    if (typeof window === "undefined") return "";
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = serializeConverterState({
      value: parsedValue.kind === "number" ? parsedValue.value : undefined,
      from: fromUnit,
      to: toUnit,
      substance: involvesIu ? substance : undefined,
    });
    const qs = toQueryString(params);
    return qs ? `${base}?${qs}` : base;
  }

  function getCopyText(): string | null {
    if (!result) return null;
    return buildConverterCopyText({
      inputValue: valueText,
      result,
      substanceLabel: activeSubstanceInfo?.label,
      shareUrl: buildCurrentShareUrl(),
    });
  }

  const unitOptions = AMOUNT_UNITS.map((u) => ({
    value: u,
    label: AMOUNT_UNIT_LABELS[u],
  }));

  return (
    <section
      data-calculator-root="true"
      aria-label="Unit converter instrument"
      className="print-card card-surface overflow-hidden p-4 sm:p-6"
    >
      <PrintCardHeader
        toolTitle="Peptide Unit Converter (mcg, mg, IU)"
        subtitle="Exact mass conversions and cited WHO/NIBSC IU conversion factors"
      />

      <div className="print-only mb-4 rounded-lg border border-border bg-paper-2 p-3 font-mono text-[9.5pt] text-ink">
        Input: {valueText} {AMOUNT_UNIT_LABELS[fromUnit]} →{" "}
        {AMOUNT_UNIT_LABELS[toUnit]}
        {activeSubstanceInfo ? ` · ${activeSubstanceInfo.label}` : ""}
      </div>

      {parsed.issues.length > 0 ? (
        <p
          role="status"
          className="print-hide mb-4 rounded-xl border border-status-research-border bg-status-research-bg px-3 py-2 text-[13px] text-status-research-fg"
        >
          One or more link parameters could not be read and fell back to default
          values.
        </p>
      ) : null}

      <div className="print-card-grid grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,410px)_minmax(0,1fr)] lg:gap-8">
        {/* Inputs */}
        <div className="print-hide space-y-5">
          <InstrumentNumberField
            id="conv-value"
            label="Amount to convert"
            value={valueText}
            onChange={(raw) => {
              setDraftValue(raw);
              if (isPositiveCompleteNumber(raw)) {
                commitQuery({ v: raw });
              }
            }}
            unitLabel={AMOUNT_UNIT_LABELS[fromUnit]}
            placeholder="250"
            error={error?.field === "value" ? error.message : undefined}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <div className="space-y-1.5">
              <span className="block text-[13.5px] font-medium text-ink">
                From
              </span>
              <SegmentedControl
                label="Convert from unit"
                size="sm"
                value={fromUnit}
                onChange={(nextFrom) => {
                  setDraftValue(null);
                  commitQuery({ from: nextFrom });
                }}
                options={unitOptions}
              />
            </div>

            <div className="flex justify-center sm:pb-0.5">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap from and to units"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-paper-2 text-ink-2 transition-colors hover:border-primary/40 hover:text-primary cursor-pointer"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[13.5px] font-medium text-ink">
                To
              </span>
              <SegmentedControl
                label="Convert to unit"
                size="sm"
                value={toUnit}
                onChange={(nextTo) => {
                  setDraftValue(null);
                  commitQuery({ to: nextTo });
                }}
                options={unitOptions}
              />
            </div>
          </div>

          {/* Substance selector when IU is chosen */}
          {involvesIu ? (
            <div className="space-y-1.5 rounded-xl border border-accent-2 bg-accent-2-tint/30 p-3.5">
              <label
                htmlFor="conv-substance"
                className="block text-[13.5px] font-medium text-ink"
              >
                Substance (IU depends on the reference standard)
              </label>
              <select
                id="conv-substance"
                value={substance ?? "other"}
                onChange={(event) => {
                  const nextSub = event.target.value as IuSubstanceId;
                  setDraftValue(null);
                  commitQuery({ sub: nextSub });
                }}
                className="h-11 w-full rounded-lg border border-input bg-card px-3 text-[14.5px] text-ink"
              >
                {IU_SUBSTANCE_IDS.map((id) => {
                  const info = IU_SUBSTANCES[id];
                  return (
                    <option key={id} value={id}>
                      {info.label}
                      {info.factorText ? ` — ${info.factorText}` : ""}
                    </option>
                  );
                })}
              </select>
              <p className="text-[12.5px] leading-[1.45] text-eyebrow">
                IU measures biological activity against a substance-specific
                standard, not weight.
              </p>
            </div>
          ) : null}
        </div>

        {/* Live output */}
        <div className="print-card-result flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-paper-2/75 p-4 sm:p-5">
          <div className="space-y-4">
            {result ? (
              result.status === "ok" && result.value !== null ? (
                <div
                  data-calc-result="unit-converter"
                  className="rounded-xl border border-border bg-card p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="eyebrow text-primary">
                      Converted amount
                    </span>
                    {result.factorText ? (
                      <span className="rounded-md border border-border-subtle bg-paper-2 px-2 py-0.5 font-mono text-[12px] text-ink-2">
                        {result.factorText}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-2 font-mono text-[14px] text-eyebrow tabular-nums">
                    {valueText} {AMOUNT_UNIT_LABELS[result.from]} =
                  </p>

                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <output
                      data-testid="conv-output"
                      className="font-mono text-[40px] font-medium leading-none tracking-[-0.03em] text-ink tabular-nums sm:text-[48px]"
                    >
                      {formatCalcNumber(result.value, 6)}
                    </output>
                    <span className="font-mono text-[18px] text-eyebrow">
                      {AMOUNT_UNIT_LABELS[result.to]}
                    </span>
                  </div>

                  {result.notes.length > 0 ? (
                    <div className="mt-4 space-y-1.5 border-t border-border-subtle pt-3.5 text-[13.5px] leading-[1.55] text-body">
                      {result.notes.map((note) => (
                        <p key={note}>{note}</p>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div
                  role="status"
                  data-calc-result="unit-converter-unavailable"
                  className="rounded-xl border border-status-research-border bg-status-research-bg p-4 sm:p-5 text-status-research-fg"
                >
                  <div className="flex items-start gap-2.5">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="space-y-1.5">
                      <p className="font-medium text-[15px]">
                        {result.status === "no-fixed-conversion"
                          ? "No fixed IU-to-mass conversion"
                          : "IU does not apply to this substance"}
                      </p>
                      {result.notes.map((note) => (
                        <p
                          key={note}
                          className="text-[14px] leading-[1.55]"
                        >
                          {note}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              )
            ) : error ? (
              <div
                role="alert"
                className="rounded-xl border border-status-restricted-border bg-status-restricted-bg p-4 text-[14.5px] text-status-restricted-fg"
              >
                {error.message}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card p-5 text-[14.5px] text-eyebrow">
                Enter an amount to convert between mcg, mg, and IU.
              </div>
            )}

            {/* Citations for IU factors whenever present */}
            {result && result.citations.length > 0 ? (
              <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                <p className="eyebrow text-eyebrow">Cited reference standard</p>
                <ul className="space-y-2 text-[13px] leading-[1.5] text-body">
                  {result.citations.map((citation) => (
                    <li key={citation.url} className="space-y-0.5">
                      <a
                        href={citation.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-baseline gap-1 font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
                      >
                        <span>{citation.title}</span>
                        <ExternalLink
                          className="h-3 w-3 shrink-0 self-center"
                          aria-hidden="true"
                        />
                      </a>
                      <p className="text-[12.5px] text-eyebrow">
                        {citation.supports} (Checked {citation.checked}.)
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="space-y-3 border-t border-border-subtle pt-4">
            <CalcActionBar
              getCopyText={getCopyText}
              getShareUrl={buildCurrentShareUrl}
              onReset={handleReset}
              disableCopy={!result}
            />
            <BrowserPrivacyLine />
          </div>
        </div>
      </div>

      <PrintCardFooter />
    </section>
  );
}
