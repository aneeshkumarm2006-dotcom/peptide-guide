"use client";

import { useState } from "react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import {
  AMOUNT_UNITS,
  AMOUNT_UNIT_LABELS,
  IU_SUBSTANCES,
  IU_SUBSTANCE_IDS,
  SYRINGE_SPECS,
  SYRINGE_TYPES,
  attempt,
  calculateDoseToUnits,
  parseDoseToUnitsState,
  serializeDoseToUnitsState,
  toQueryString,
  type AmountUnit,
  type IuSubstanceId,
  type SyringeType,
} from "@/lib/calc";
import { SyringeVisual } from "@/components/site/syringe-visual";
import {
  buildDoseToUnitsCopyText,
  formatCalcNumber,
  parseRawNumberInput,
} from "@/components/tools/calc-format";
import {
  BrowserPrivacyLine,
  CalcActionBar,
  CalcWarningList,
  InlineUnitSelector,
  InstrumentNumberField,
  PrintCardFooter,
  PrintCardHeader,
  SegmentedControl,
} from "@/components/tools/calc-primitives";

const STARTER = {
  dose: "250",
  doseUnit: "mcg" as AmountUnit,
  concentration: "2.5",
  concentrationUnit: "mg" as AmountUnit,
  syringe: "U-100" as SyringeType,
};

const doseQueryParsers = {
  dose: parseAsString,
  du: parseAsStringLiteral(AMOUNT_UNITS),
  conc: parseAsString,
  cu: parseAsStringLiteral(AMOUNT_UNITS),
  syr: parseAsStringLiteral(SYRINGE_TYPES),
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

export function DoseCalculator() {
  const [query, setQuery] = useQueryStates(doseQueryParsers, QUERY_OPTIONS);
  const [draft, setDraft] = useState<{ key: string; value: string } | null>(
    null,
  );

  const parsed = parseDoseToUnitsState({
    dose: query.dose ?? undefined,
    du: query.du ?? undefined,
    conc: query.conc ?? undefined,
    cu: query.cu ?? undefined,
    syr: query.syr ?? undefined,
    sub: query.sub ?? undefined,
  });

  const urlDoseText =
    parsed.state.dose !== undefined ? String(parsed.state.dose) : STARTER.dose;
  const doseUnit: AmountUnit = query.du ?? STARTER.doseUnit;
  const urlConcText =
    parsed.state.concentration !== undefined
      ? String(parsed.state.concentration)
      : STARTER.concentration;
  const concUnit: AmountUnit = query.cu ?? STARTER.concentrationUnit;
  const syringe: SyringeType = query.syr ?? STARTER.syringe;
  const substance: IuSubstanceId | undefined = parsed.state.substance;

  const doseText = draft?.key === "dose" ? draft.value : urlDoseText;
  const concText = draft?.key === "conc" ? draft.value : urlConcText;

  const showSubstancePicker = doseUnit === "iu" || concUnit === "iu";

  function commitQuery(overrides: {
    dose?: string;
    du?: AmountUnit;
    conc?: string;
    cu?: AmountUnit;
    syr?: SyringeType;
    sub?: IuSubstanceId | null;
  }) {
    const nextDose = overrides.dose ?? doseText;
    const nextDu = overrides.du ?? doseUnit;
    const nextConc = overrides.conc ?? concText;
    const nextCu = overrides.cu ?? concUnit;
    const nextSyr = overrides.syr ?? syringe;
    const nextSub =
      overrides.sub !== undefined ? overrides.sub : (substance ?? null);

    const doseNum = Number(nextDose.trim());
    const concNum = Number(nextConc.trim());

    const serialized = serializeDoseToUnitsState({
      dose: Number.isFinite(doseNum) && doseNum > 0 ? doseNum : undefined,
      doseUnit: nextDu,
      concentration:
        Number.isFinite(concNum) && concNum > 0 ? concNum : undefined,
      concentrationUnit: nextCu,
      syringe: nextSyr,
      substance: nextSub ?? undefined,
    });

    void setQuery({
      dose: serialized.dose ?? null,
      du: (serialized.du as AmountUnit | undefined) ?? null,
      conc: serialized.conc ?? null,
      cu: (serialized.cu as AmountUnit | undefined) ?? null,
      syr: (serialized.syr as SyringeType | undefined) ?? null,
      sub: (serialized.sub as IuSubstanceId | undefined) ?? null,
    });
  }

  function handleReset() {
    setDraft(null);
    void setQuery({
      dose: null,
      du: null,
      conc: null,
      cu: null,
      syr: null,
      sub: null,
    });
  }

  const parsedDose = parseRawNumberInput(doseText);
  const parsedConc = parseRawNumberInput(concText);

  const missing: string[] = [];
  if (parsedDose.kind === "empty") missing.push("target dose");
  if (parsedConc.kind === "empty") missing.push("solution concentration");

  const outcome =
    missing.length === 0
      ? attempt(() =>
          calculateDoseToUnits({
            dose: {
              value: parsedDose.kind === "number" ? parsedDose.value : Number.NaN,
              unit: doseUnit,
            },
            concentration: {
              value: parsedConc.kind === "number" ? parsedConc.value : Number.NaN,
              unit: concUnit,
            },
            syringe,
            substance: showSubstancePicker ? substance : undefined,
          }),
        )
      : null;

  const result = outcome && outcome.ok ? outcome.value : null;
  const error = outcome && !outcome.ok ? outcome.error : null;

  function buildCurrentShareUrl(): string {
    if (typeof window === "undefined") return "";
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = serializeDoseToUnitsState({
      dose: parsedDose.kind === "number" ? parsedDose.value : undefined,
      doseUnit,
      concentration: parsedConc.kind === "number" ? parsedConc.value : undefined,
      concentrationUnit: concUnit,
      syringe,
      substance: showSubstancePicker ? substance : undefined,
    });
    const qs = toQueryString(params);
    return qs ? `${base}?${qs}` : base;
  }

  function getCopyText(): string | null {
    if (!result) return null;
    return buildDoseToUnitsCopyText({
      doseValue: doseText,
      doseUnit,
      concValue: concText,
      concUnit,
      result,
      shareUrl: buildCurrentShareUrl(),
    });
  }

  return (
    <section
      data-calculator-root="true"
      aria-label="Dose-to-units calculator instrument"
      className="print-card card-surface overflow-hidden p-4 sm:p-6"
    >
      <PrintCardHeader
        toolTitle="Dose-to-Units Calculator"
        subtitle="Convert a known solution strength and target dose into syringe units"
      />

      <div className="print-only mb-4 rounded-lg border border-border bg-paper-2 p-3 font-mono text-[9.5pt] text-ink">
        Inputs: {doseText} {AMOUNT_UNIT_LABELS[doseUnit]} dose · {concText}{" "}
        {AMOUNT_UNIT_LABELS[concUnit]}/mL concentration · {syringe} syringe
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

      <div className="print-card-grid grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-8">
        <div className="print-hide space-y-5">
          <InstrumentNumberField
            id="dose-target"
            label="Target dose"
            hint="Amount per draw"
            value={doseText}
            onChange={(raw) => {
              setDraft({ key: "dose", value: raw });
              if (isPositiveCompleteNumber(raw)) {
                commitQuery({ dose: raw });
              }
            }}
            placeholder="250"
            error={error?.field === "dose" ? error.message : undefined}
            unitSlot={
              <InlineUnitSelector
                label="Dose unit"
                value={doseUnit}
                onChange={(unit) => {
                  setDraft(null);
                  commitQuery({ du: unit });
                }}
                options={[
                  { value: "mcg", label: "mcg" },
                  { value: "mg", label: "mg" },
                  { value: "iu", label: "IU" },
                ]}
              />
            }
          />

          <InstrumentNumberField
            id="dose-conc"
            label="Concentration"
            hint="Strength per mL"
            value={concText}
            onChange={(raw) => {
              setDraft({ key: "conc", value: raw });
              if (isPositiveCompleteNumber(raw)) {
                commitQuery({ conc: raw });
              }
            }}
            placeholder="2.5"
            error={error?.field === "concentration" ? error.message : undefined}
            unitSlot={
              <InlineUnitSelector
                label="Concentration unit per mL"
                value={concUnit}
                onChange={(unit) => {
                  setDraft(null);
                  commitQuery({ cu: unit });
                }}
                options={[
                  { value: "mcg", label: "mcg/mL" },
                  { value: "mg", label: "mg/mL" },
                  { value: "iu", label: "IU/mL" },
                ]}
              />
            }
          />

          {showSubstancePicker ? (
            <div className="space-y-1.5 rounded-xl border border-accent-2 bg-accent-2-tint/30 p-3">
              <label
                htmlFor="dose-substance"
                className="block text-[13px] font-medium text-ink"
              >
                Substance (needed when mixing IU with mg/mcg)
              </label>
              <select
                id="dose-substance"
                value={substance ?? "other"}
                onChange={(event) => {
                  const nextSub = event.target.value as IuSubstanceId;
                  setDraft(null);
                  commitQuery({ sub: nextSub });
                }}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-[14px] text-ink"
              >
                {IU_SUBSTANCE_IDS.map((id) => {
                  const info = IU_SUBSTANCES[id];
                  return (
                    <option key={id} value={id}>
                      {info.label}
                      {info.factorText ? ` (${info.factorText})` : ""}
                    </option>
                  );
                })}
              </select>
              {error?.field === "substance" ? (
                <p role="alert" className="text-[13px] text-status-restricted-fg">
                  {error.message}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <span className="block text-[13.5px] font-medium text-ink">
              Syringe barrel size
            </span>
            <SegmentedControl
              label="Syringe barrel size"
              value={syringe}
              onChange={(nextSyr) => {
                setDraft(null);
                commitQuery({ syr: nextSyr });
              }}
              options={SYRINGE_TYPES.map((type) => ({
                value: type,
                label: type,
                sublabel: `${SYRINGE_SPECS[type].capacityMl} mL`,
              }))}
            />
          </div>
        </div>

        <div className="print-card-result flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-paper-2/75 p-4 sm:p-5">
          <div className="space-y-4">
            {result ? (
              <>
                <div
                  data-calc-result="dose-to-units"
                  className="rounded-xl border border-border bg-card p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="eyebrow text-primary">
                      Draw volume ({result.syringe})
                    </span>
                    <span className="font-mono text-[13px] text-eyebrow tabular-nums">
                      {formatCalcNumber(result.mlToDraw, 4)} mL
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <output
                      data-testid="dose-units-output"
                      className="font-mono text-[42px] font-medium leading-none tracking-[-0.03em] text-ink tabular-nums sm:text-[50px]"
                    >
                      {formatCalcNumber(result.unitsToDraw, 2)}
                    </output>
                    <span className="font-mono text-[18px] text-eyebrow">
                      {result.unitsToDraw === 1 ? "unit" : "units"}
                    </span>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border-subtle pt-4">
                    <div>
                      <dt className="font-mono text-[11px] uppercase tracking-[0.08em] text-eyebrow">
                        Per syringe unit
                      </dt>
                      <dd className="mt-1 font-mono text-[15px] font-medium text-ink tabular-nums">
                        {result.basis === "iu"
                          ? `${formatCalcNumber(result.concentration.iuPerUnit, 3)} IU`
                          : `${formatCalcNumber(result.concentration.mcgPerUnit, 3)} mcg`}
                      </dd>
                    </div>

                    <div>
                      <dt className="font-mono text-[11px] uppercase tracking-[0.08em] text-eyebrow">
                        Per mL
                      </dt>
                      <dd className="mt-1 font-mono text-[15px] font-medium text-ink tabular-nums">
                        {result.basis === "iu"
                          ? `${formatCalcNumber(result.concentration.iuPerMl, 2)} IU/mL`
                          : `${formatCalcNumber(result.concentration.mgPerMl, 3)} mg/mL`}
                      </dd>
                    </div>
                  </dl>
                </div>

                <SyringeVisual
                  syringeType={result.syringe}
                  units={result.unitsExact}
                  embedded
                  showWarnings={false}
                />

                <CalcWarningList
                  warnings={result.warnings}
                  splitDraws={result.splitDraws}
                  roundedOptions={result.roundedOptions}
                  basis={result.basis}
                />
              </>
            ) : error ? (
              <div
                role="alert"
                className="rounded-xl border border-status-restricted-border bg-status-restricted-bg p-4 text-[14.5px] leading-[1.55] text-status-restricted-fg"
              >
                <p className="font-medium">Check your inputs</p>
                <p className="mt-1">{error.message}</p>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card p-5 text-[14.5px] text-eyebrow">
                Enter {missing.join(" and ")} to calculate syringe units.
              </div>
            )}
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
