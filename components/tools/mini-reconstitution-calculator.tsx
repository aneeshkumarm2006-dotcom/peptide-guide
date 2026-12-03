"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Calculator } from "lucide-react";
import {
  SYRINGE_TYPES,
  attempt,
  calculateReconstitution,
  serializeReconstitutionState,
  toQueryString,
  type AmountUnit,
  type SyringeType,
} from "@/lib/calc";
import { SyringeVisual } from "@/components/site/syringe-visual";
import {
  formatCalcNumber,
  formatPeptideSlugLabel,
  parseRawNumberInput,
  parseShortcodeAmount,
} from "@/components/tools/calc-format";
import {
  CalcWarningList,
  InlineUnitSelector,
  InstrumentNumberField,
  SegmentedControl,
} from "@/components/tools/calc-primitives";
import { cn } from "@/lib/utils";

export interface MiniReconstitutionCalculatorProps {
  /** Peptide slug (e.g. "semaglutide") from profile page or `{{calculator peptide="..."}}`. */
  peptide?: string;
  /** Optional display name (falls back to formatting `peptide`). */
  peptideName?: string;
  /** Default vial size in mg (string or number). */
  vial?: string | number;
  /** Default water volume in mL (string or number). */
  water?: string | number;
  /** Default target dose (accepts "250mcg", "0.25mg", or numeric "250"). */
  dose?: string | number;
  /** Optional explicit default dose unit when `dose` carries no suffix. */
  doseUnit?: AmountUnit;
  /** Default syringe barrel. */
  syringe?: SyringeType;
  /** Optional short disclaimer or preset context line. */
  note?: string;
  className?: string;
}

/**
 * Compact interactive reconstitution widget for peptide profile pages and
 * `{{calculator peptide="..."}}` Markdown blocks. Keeps local state (does not
 * mutate the host page's URL) and links directly to the full calculator with
 * its current values serialized in the query string.
 */
export function MiniReconstitutionCalculator({
  peptide,
  peptideName,
  vial,
  water,
  dose,
  doseUnit: defaultDoseUnitProp = "mcg",
  syringe: defaultSyringe = "U-100",
  note,
  className,
}: MiniReconstitutionCalculatorProps) {
  const uid = useId();
  const initialDose = parseShortcodeAmount(dose, "250", defaultDoseUnitProp);

  const [vialText, setVialText] = useState<string>(
    vial !== undefined && String(vial).trim() !== "" ? String(vial).trim() : "5",
  );
  const [waterText, setWaterText] = useState<string>(
    water !== undefined && String(water).trim() !== ""
      ? String(water).trim()
      : "2",
  );
  const [doseText, setDoseText] = useState<string>(initialDose.valueText);
  const [doseUnit, setDoseUnit] = useState<AmountUnit>(
    initialDose.unit === "iu" ? "mcg" : initialDose.unit,
  );
  const [syringe, setSyringe] = useState<SyringeType>(
    SYRINGE_TYPES.includes(defaultSyringe) ? defaultSyringe : "U-100",
  );

  const displayName =
    peptideName?.trim() || (peptide ? formatPeptideSlugLabel(peptide) : null);

  const parsedVial = parseRawNumberInput(vialText);
  const parsedWater = parseRawNumberInput(waterText);
  const parsedDose = parseRawNumberInput(doseText);

  const allPresent =
    parsedVial.kind === "number" &&
    parsedWater.kind === "number" &&
    parsedDose.kind === "number";

  const outcome = allPresent
    ? attempt(() =>
        calculateReconstitution({
          vial: { value: parsedVial.value, unit: "mg" },
          waterMl: parsedWater.value,
          dose: { value: parsedDose.value, unit: doseUnit },
          syringe,
        }),
      )
    : null;

  const result = outcome && outcome.ok ? outcome.value : null;
  const error = outcome && !outcome.ok ? outcome.error : null;

  // Build deep link to the full calculator carrying current inputs
  const queryParams = serializeReconstitutionState({
    vial: parsedVial.kind === "number" ? parsedVial.value : undefined,
    vialUnit: "mg",
    water: parsedWater.kind === "number" ? parsedWater.value : undefined,
    dose: parsedDose.kind === "number" ? parsedDose.value : undefined,
    doseUnit,
    syringe,
  });
  const orderedParams: Record<string, string> = {};
  if (peptide) orderedParams.peptide = peptide;
  Object.assign(orderedParams, queryParams);
  const qs = toQueryString(orderedParams);
  const fullCalculatorHref = qs
    ? `/tools/reconstitution-calculator?${qs}`
    : "/tools/reconstitution-calculator";

  return (
    <aside
      data-calculator-root="true"
      data-calculator-embed="true"
      data-peptide={peptide ?? ""}
      aria-label={
        displayName
          ? `Reconstitution calculator for ${displayName}`
          : "Reconstitution calculator"
      }
      className={cn(
        "my-6 rounded-2xl border border-accent-2 bg-card p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex flex-col gap-3 border-b border-border-subtle pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="eyebrow flex items-center gap-1.5 text-primary">
            <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Maths, not prescriptions · Quick calculator</span>
          </p>
          <p className="font-serif text-[20px] font-normal leading-[1.2] tracking-[-0.02em] text-ink">
            {displayName
              ? `${displayName} reconstitution maths`
              : "Reconstitution maths"}
          </p>
          {note ? (
            <p className="text-[13px] leading-[1.5] text-eyebrow">{note}</p>
          ) : null}
        </div>

        <Link
          href={fullCalculatorHref}
          prefetch={false}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-paper-2 px-3.5 py-2 text-[13.5px] font-medium text-primary transition-colors hover:border-primary/40 hover:text-primary-hover"
        >
          <span>Open full calculator</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Compact aligned inputs */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <InstrumentNumberField
          id={`mini-vial-${uid}`}
          label="Vial"
          value={vialText}
          onChange={setVialText}
          unitLabel="mg"
          placeholder="5"
          error={error?.field === "vial" ? error.message : undefined}
        />

        <InstrumentNumberField
          id={`mini-water-${uid}`}
          label="Water"
          value={waterText}
          onChange={setWaterText}
          unitLabel="mL"
          placeholder="2"
          error={error?.field === "water" ? error.message : undefined}
        />

        <InstrumentNumberField
          id={`mini-dose-${uid}`}
          label="Dose"
          value={doseText}
          onChange={setDoseText}
          placeholder="250"
          error={error?.field === "dose" ? error.message : undefined}
          unitSlot={
            <InlineUnitSelector
              label="Mini calculator dose unit"
              value={doseUnit}
              onChange={setDoseUnit}
              options={[
                { value: "mcg", label: "mcg" },
                { value: "mg", label: "mg" },
              ]}
            />
          }
        />
      </div>

      <div className="mt-3 max-w-[300px]">
        <SegmentedControl
          label="Mini calculator syringe barrel"
          size="sm"
          value={syringe}
          onChange={setSyringe}
          options={SYRINGE_TYPES.map((type) => ({
            value: type,
            label: type,
          }))}
        />
      </div>

      {/* Live readout + responsive syringe */}
      <div className="mt-4 space-y-3 rounded-xl border border-border-subtle bg-paper-2/75 p-3.5 sm:p-4">
        {result ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <output className="font-mono text-[32px] font-medium leading-none tracking-[-0.03em] text-ink tabular-nums">
                  {formatCalcNumber(result.unitsToDraw, 2)}
                </output>
                <span className="font-mono text-[14px] text-eyebrow">
                  {result.unitsToDraw === 1 ? "unit" : "units"} (
                  {formatCalcNumber(result.mlToDraw, 4)} mL)
                </span>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[12.5px] text-eyebrow tabular-nums">
                <span>
                  {formatCalcNumber(result.concentration.mcgPerUnit, 2)} mcg/unit
                </span>
                <span>
                  {formatCalcNumber(result.dosesPerVial, 0)} whole doses
                </span>
              </div>
            </div>

            <SyringeVisual
              syringeType={result.syringe}
              units={result.unitsExact}
              embedded
              showCaption={false}
              showWarnings={false}
            />

            <CalcWarningList
              warnings={result.warnings}
              splitDraws={result.splitDraws}
              roundedOptions={result.roundedOptions}
              basis={result.basis}
              compact
            />
          </>
        ) : error ? (
          <p role="alert" className="text-[13.5px] text-status-restricted-fg">
            {error.message}
          </p>
        ) : (
          <p className="text-[13.5px] text-eyebrow">
            Enter vial mg, water mL, and target dose to calculate draw units.
          </p>
        )}

        <p className="text-[12px] text-eyebrow">
          Runs in your browser; nothing is stored or sent. Arithmetic only, not
          a dosing recommendation.
        </p>
      </div>
    </aside>
  );
}
