"use client";

import { useState } from "react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { Layers, Plus, Trash2 } from "lucide-react";
import {
  AMOUNT_UNITS,
  AMOUNT_UNIT_LABELS,
  FREQUENCY_PRESETS,
  IU_SUBSTANCES,
  IU_SUBSTANCE_IDS,
  MAX_BLEND_PEPTIDES,
  MIN_BLEND_PEPTIDES,
  SYRINGE_SPECS,
  SYRINGE_TYPES,
  VIAL_UNITS,
  attempt,
  calculateBlend,
  calculateReconstitution,
  cleanLabel,
  parseBlendState,
  parseReconstitutionState,
  serializeBlendState,
  serializeReconstitutionState,
  toQueryString,
  type AmountUnit,
  type BlendPeptideState,
  type IuSubstanceId,
  type SyringeType,
  type VialUnit,
} from "@/lib/calc";
import type { BlendSummaryDTO, PeptideCalculatorPresetDTO } from "@/lib/data/types";
import { SyringeVisual } from "@/components/site/syringe-visual";
import {
  buildBlendCopyText,
  buildReconstitutionCopyText,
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
import { cn } from "@/lib/utils";

const MODES = ["single", "blend"] as const;
type CalcMode = (typeof MODES)[number];

const WATER_SHORTCUTS = [1, 2, 2.5, 3] as const;

const STARTER_SINGLE = {
  vial: "5",
  vialUnit: "mg" as VialUnit,
  water: "2",
  dose: "250",
  doseUnit: "mcg" as AmountUnit,
  syringe: "U-100" as SyringeType,
};

const STARTER_BLEND_PEPTIDES: readonly BlendPeptideState[] = [
  { label: "Peptide A", vialMg: 5 },
  { label: "Peptide B", vialMg: 5 },
];

const reconstitutionQueryParsers = {
  mode: parseAsStringLiteral(MODES),
  peptide: parseAsString,
  vial: parseAsString,
  vu: parseAsStringLiteral(VIAL_UNITS),
  water: parseAsString,
  dose: parseAsString,
  du: parseAsStringLiteral(AMOUNT_UNITS),
  syr: parseAsStringLiteral(SYRINGE_TYPES),
  freq: parseAsString,
  sub: parseAsStringLiteral(IU_SUBSTANCE_IDS),
  pep: parseAsString,
  names: parseAsString,
  anchor: parseAsString,
};

const QUERY_OPTIONS = {
  history: "replace" as const,
  shallow: true,
  clearOnDefault: true,
};

/**
 * Starting figures for a page that opens the calculator already filled in
 * (per-vial pages, blend profiles). A link's own parameters still win, and
 * Reset returns to these figures.
 */
export interface ReconstitutionCalculatorInitial {
  /** Single-vial figures. */
  single?: {
    /** Name shown on the printed card. */
    label?: string;
    vialMg: number;
    waterMl: number;
    targetDoseMcg: number;
    syringeType: SyringeType;
  };
  /** Opens in blend mode with these components. */
  blend?: {
    rows: readonly { label: string; vialMg: number }[];
    waterMl: number;
    /** The anchor (first) component's dose, in mcg. */
    anchorDoseMcg: number;
    syringeType: SyringeType;
  };
}

export interface ReconstitutionCalculatorProps {
  presets: readonly PeptideCalculatorPresetDTO[];
  blendPresets?: readonly BlendSummaryDTO[];
  initial?: ReconstitutionCalculatorInitial;
}

interface DraftEdit {
  key: string;
  value: string;
}

function isPositiveCompleteNumber(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith(".")) return false;
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0;
}

function serializeBlendPepParam(rows: readonly { vialMg: string }[]): string {
  return rows
    .map((row) => {
      const n = Number(row.vialMg.trim());
      return Number.isFinite(n) && n > 0 ? String(n) : "";
    })
    .join(",");
}

function serializeBlendNamesParam(
  rows: readonly { label: string }[],
): string | null {
  const cleaned = rows.map((row) => cleanLabel(row.label) ?? "");
  return cleaned.some((name) => name.length > 0) ? cleaned.join(",") : null;
}

export function ReconstitutionCalculator({
  presets,
  blendPresets = [],
  initial,
}: ReconstitutionCalculatorProps) {
  const [query, setQuery] = useQueryStates(
    reconstitutionQueryParsers,
    QUERY_OPTIONS,
  );
  const [draft, setDraft] = useState<DraftEdit | null>(null);

  // Determine active mode: explicit `mode`, else `pep` in the link, else the page's own default
  const defaultMode: CalcMode = initial?.blend ? "blend" : "single";
  const activeMode: CalcMode =
    query.mode ?? (query.pep !== null ? "blend" : defaultMode);
  const initialSingle = initial?.single ?? null;
  const initialBlend = initial?.blend ?? null;

  // Match optional DB peptide preset from `?peptide=slug`
  const matchedPreset = query.peptide
    ? presets.find((p) => p.slug === query.peptide) ?? null
    : null;

  // Parse URL params through lib/calc's url-state parsers so mangled links fall back cleanly
  const rawParams: Record<string, string | undefined> = {
    vial: query.vial ?? undefined,
    vu: query.vu ?? undefined,
    water: query.water ?? undefined,
    dose: query.dose ?? undefined,
    du: query.du ?? undefined,
    syr: query.syr ?? undefined,
    freq: query.freq ?? undefined,
    sub: query.sub ?? undefined,
    pep: query.pep ?? undefined,
    names: query.names ?? undefined,
    anchor: query.anchor ?? undefined,
  };

  const parsedSingle = parseReconstitutionState(rawParams);
  const parsedBlend = parseBlendState(rawParams);

  // A single-vial page's label stays only while its own figures are untouched
  const initialLabel =
    initialSingle?.label && query.vial === null ? initialSingle.label : undefined;

  // Figures to use when the link says nothing: a blend page's own mix, then a
  // matched DB preset, then a single-vial page's figures, then the starter example.
  const fallback =
    activeMode === "blend" && initialBlend
      ? {
          vial: STARTER_SINGLE.vial,
          water: String(initialBlend.waterMl),
          dose: String(initialBlend.anchorDoseMcg),
          syringe: initialBlend.syringeType,
        }
      : matchedPreset
        ? {
            vial: String(matchedPreset.vialMg),
            water: String(matchedPreset.waterMl),
            dose: String(matchedPreset.targetDoseMcg),
            syringe: matchedPreset.syringeType,
          }
        : initialSingle
          ? {
              vial: String(initialSingle.vialMg),
              water: String(initialSingle.waterMl),
              dose: String(initialSingle.targetDoseMcg),
              syringe: initialSingle.syringeType,
            }
          : STARTER_SINGLE;

  // Derive active single-mode values (URL > fallback figures)
  const urlVialText =
    parsedSingle.state.vial !== undefined
      ? String(parsedSingle.state.vial)
      : fallback.vial;
  const vialUnit: VialUnit = query.vu ?? STARTER_SINGLE.vialUnit;
  const urlWaterText =
    parsedSingle.state.water !== undefined
      ? String(parsedSingle.state.water)
      : fallback.water;
  const urlDoseText =
    parsedSingle.state.dose !== undefined
      ? String(parsedSingle.state.dose)
      : fallback.dose;
  const doseUnit: AmountUnit = query.du ?? STARTER_SINGLE.doseUnit;
  const syringe: SyringeType = query.syr ?? fallback.syringe;
  const urlFreqText =
    parsedSingle.state.dosesPerWeek !== undefined
      ? String(parsedSingle.state.dosesPerWeek)
      : "";
  const substance: IuSubstanceId | undefined = parsedSingle.state.substance;

  // Derive active blend-mode rows (URL > page's own blend > starter 2-peptide example)
  const hasBlendUrlPeptides = query.pep !== null || query.names !== null;
  const urlBlendRows = (
    hasBlendUrlPeptides
      ? parsedBlend.state.peptides
      : (initialBlend?.rows ?? STARTER_BLEND_PEPTIDES)
  ).map((item, idx) => ({
    label: item.label ?? (hasBlendUrlPeptides ? "" : `Peptide ${idx + 1}`),
    vialMg:
      item.vialMg !== undefined
        ? String(item.vialMg)
        : hasBlendUrlPeptides
          ? ""
          : "5",
  }));
  const anchorIndex = Math.min(
    parsedBlend.state.anchorIndex,
    Math.max(0, urlBlendRows.length - 1),
  );

  // Resolve displayed text (active typing draft overrides derived URL value)
  const vialText = draft?.key === "vial" ? draft.value : urlVialText;
  const waterText = draft?.key === "water" ? draft.value : urlWaterText;
  const doseText = draft?.key === "dose" ? draft.value : urlDoseText;
  const freqText = draft?.key === "freq" ? draft.value : urlFreqText;

  const blendRows = urlBlendRows.map((row, idx) => ({
    label:
      draft?.key === `blend-name-${idx}` ? draft.value : row.label,
    vialMg:
      draft?.key === `blend-mg-${idx}` ? draft.value : row.vialMg,
  }));

  // Helper to commit full self-contained single-mode URL state
  function commitSingleQuery(overrides: {
    peptide?: string | null;
    vial?: string;
    vu?: VialUnit;
    water?: string;
    dose?: string;
    du?: AmountUnit;
    syr?: SyringeType;
    freq?: string;
    sub?: IuSubstanceId | null;
  }) {
    const nextVial = overrides.vial ?? vialText;
    const nextVu = overrides.vu ?? vialUnit;
    const nextWater = overrides.water ?? waterText;
    const nextDose = overrides.dose ?? doseText;
    const nextDu = overrides.du ?? doseUnit;
    const nextSyr = overrides.syr ?? syringe;
    const nextFreq = overrides.freq ?? freqText;
    const nextSub =
      overrides.sub !== undefined ? overrides.sub : (substance ?? null);
    const nextPeptide =
      overrides.peptide !== undefined ? overrides.peptide : null;

    const vialNum = Number(nextVial.trim());
    const waterNum = Number(nextWater.trim());
    const doseNum = Number(nextDose.trim());
    const freqNum = Number(nextFreq.trim());

    const serialized = serializeReconstitutionState({
      vial: Number.isFinite(vialNum) && vialNum > 0 ? vialNum : undefined,
      vialUnit: nextVu,
      water: Number.isFinite(waterNum) && waterNum > 0 ? waterNum : undefined,
      dose: Number.isFinite(doseNum) && doseNum > 0 ? doseNum : undefined,
      doseUnit: nextDu,
      syringe: nextSyr,
      dosesPerWeek:
        nextFreq.trim() !== "" && Number.isFinite(freqNum) && freqNum > 0
          ? freqNum
          : undefined,
      substance: nextSub ?? undefined,
    });

    void setQuery({
      mode: defaultMode === "single" ? null : "single",
      peptide: nextPeptide,
      vial: serialized.vial ?? null,
      vu: (serialized.vu as VialUnit | undefined) ?? null,
      water: serialized.water ?? null,
      dose: serialized.dose ?? null,
      du: (serialized.du as AmountUnit | undefined) ?? null,
      syr: (serialized.syr as SyringeType | undefined) ?? null,
      freq: serialized.freq ?? null,
      sub: (serialized.sub as IuSubstanceId | undefined) ?? null,
      pep: null,
      names: null,
      anchor: null,
    });
  }

  function commitBlendQuery(overrides: {
    rows?: readonly { label: string; vialMg: string }[];
    water?: string;
    anchor?: number;
    dose?: string;
    du?: AmountUnit;
    syr?: SyringeType;
    freq?: string;
    sub?: IuSubstanceId | null;
  }) {
    const nextRows = overrides.rows ?? blendRows;
    const nextWater = overrides.water ?? waterText;
    const nextAnchor = overrides.anchor ?? anchorIndex;
    const nextDose = overrides.dose ?? doseText;
    const nextDu = overrides.du ?? doseUnit;
    const nextSyr = overrides.syr ?? syringe;
    const nextFreq = overrides.freq ?? freqText;
    const nextSub =
      overrides.sub !== undefined ? overrides.sub : (substance ?? null);

    const waterNum = Number(nextWater.trim());
    const doseNum = Number(nextDose.trim());
    const freqNum = Number(nextFreq.trim());

    void setQuery({
      mode: "blend",
      peptide: null,
      vial: null,
      vu: null,
      pep: serializeBlendPepParam(nextRows),
      names: serializeBlendNamesParam(nextRows),
      anchor: nextAnchor === 0 ? null : String(nextAnchor),
      water:
        Number.isFinite(waterNum) && waterNum > 0 ? String(waterNum) : null,
      dose: Number.isFinite(doseNum) && doseNum > 0 ? String(doseNum) : null,
      du: nextDu === "mcg" ? null : nextDu,
      syr: nextSyr === "U-100" ? null : nextSyr,
      freq:
        nextFreq.trim() !== "" && Number.isFinite(freqNum) && freqNum > 0
          ? String(freqNum)
          : null,
      sub: nextSub,
    });
  }

  function handlePresetSelect(preset: PeptideCalculatorPresetDTO) {
    setDraft(null);
    commitSingleQuery({
      peptide: preset.slug,
      vial: String(preset.vialMg),
      vu: "mg",
      water: String(preset.waterMl),
      dose: String(preset.targetDoseMcg),
      du: "mcg",
      syr: preset.syringeType,
      sub: null,
    });
  }

  function handleBlendPresetSelect(blend: BlendSummaryDTO) {
    setDraft(null);
    const rows = blend.components.slice(0, MAX_BLEND_PEPTIDES).map((item) => ({
      label: item.peptide.name,
      vialMg: String(item.mg),
    }));
    if (rows.length < MIN_BLEND_PEPTIDES) return;
    commitBlendQuery({
      rows,
      water: "2",
      anchor: 0,
      dose: "250",
      du: "mcg",
      syr: "U-100",
    });
  }

  function handleModeChange(nextMode: CalcMode) {
    setDraft(null);
    if (nextMode === "single") {
      commitSingleQuery({});
    } else {
      commitBlendQuery({});
    }
  }

  function handleReset() {
    setDraft(null);
    void setQuery({
      mode: null,
      peptide: null,
      vial: null,
      vu: null,
      water: null,
      dose: null,
      du: null,
      syr: null,
      freq: null,
      sub: null,
      pep: null,
      names: null,
      anchor: null,
    });
  }

  // ----- Live calculation (100% delegated to lib/calc) -----
  const showSubstancePicker =
    activeMode === "single"
      ? vialUnit === "iu" || doseUnit === "iu"
      : doseUnit === "iu";

  const parsedVial = parseRawNumberInput(vialText);
  const parsedWater = parseRawNumberInput(waterText);
  const parsedDose = parseRawNumberInput(doseText);
  const parsedFreq = parseRawNumberInput(freqText);

  const singleMissingFields: string[] = [];
  if (parsedVial.kind === "empty") singleMissingFields.push("vial size");
  if (parsedWater.kind === "empty") singleMissingFields.push("water volume");
  if (parsedDose.kind === "empty") singleMissingFields.push("target dose");

  const singleOutcome =
    activeMode === "single" && singleMissingFields.length === 0
      ? attempt(() =>
          calculateReconstitution({
            vial: {
              value: parsedVial.kind === "number" ? parsedVial.value : Number.NaN,
              unit: vialUnit,
            },
            waterMl:
              parsedWater.kind === "number" ? parsedWater.value : Number.NaN,
            dose: {
              value: parsedDose.kind === "number" ? parsedDose.value : Number.NaN,
              unit: doseUnit,
            },
            syringe,
            dosesPerWeek:
              parsedFreq.kind === "number" ? parsedFreq.value : undefined,
            substance: showSubstancePicker ? substance : undefined,
          }),
        )
      : null;

  const parsedBlendMgs = blendRows.map((row) => parseRawNumberInput(row.vialMg));
  const blendMissingFields: string[] = [];
  if (parsedBlendMgs.some((m) => m.kind === "empty")) {
    blendMissingFields.push("each peptide's mg amount");
  }
  if (parsedWater.kind === "empty") blendMissingFields.push("water volume");
  if (parsedDose.kind === "empty") blendMissingFields.push("anchor dose");

  const blendOutcome =
    activeMode === "blend" && blendMissingFields.length === 0
      ? attempt(() =>
          calculateBlend({
            peptides: blendRows.map((row, idx) => ({
              label: cleanLabel(row.label),
              vialMg:
                parsedBlendMgs[idx]?.kind === "number"
                  ? parsedBlendMgs[idx].value
                  : Number.NaN,
            })),
            waterMl:
              parsedWater.kind === "number" ? parsedWater.value : Number.NaN,
            anchorIndex,
            dose: {
              value: parsedDose.kind === "number" ? parsedDose.value : Number.NaN,
              unit: doseUnit,
            },
            syringe,
            dosesPerWeek:
              parsedFreq.kind === "number" ? parsedFreq.value : undefined,
            substance: showSubstancePicker ? substance : undefined,
          }),
        )
      : null;

  const activeError =
    activeMode === "single"
      ? singleOutcome && !singleOutcome.ok
        ? singleOutcome.error
        : null
      : blendOutcome && !blendOutcome.ok
        ? blendOutcome.error
        : null;

  const singleResult =
    singleOutcome && singleOutcome.ok ? singleOutcome.value : null;
  const blendResult =
    blendOutcome && blendOutcome.ok ? blendOutcome.value : null;
  const activeDrawResult = activeMode === "single" ? singleResult : blendResult;

  function buildCurrentShareUrl(): string {
    if (typeof window === "undefined") return "";
    const base = `${window.location.origin}${window.location.pathname}`;
    if (activeMode === "single") {
      const params = serializeReconstitutionState({
        vial: parsedVial.kind === "number" ? parsedVial.value : undefined,
        vialUnit,
        water: parsedWater.kind === "number" ? parsedWater.value : undefined,
        dose: parsedDose.kind === "number" ? parsedDose.value : undefined,
        doseUnit,
        syringe,
        dosesPerWeek:
          parsedFreq.kind === "number" ? parsedFreq.value : undefined,
        substance: showSubstancePicker ? substance : undefined,
      });
      if (matchedPreset) {
        params.peptide = matchedPreset.slug;
      }
      const qs = toQueryString(params);
      return qs ? `${base}?${qs}` : base;
    }

    const blendParams = serializeBlendState({
      peptides: blendRows.map((row, idx) => ({
        label: row.label,
        vialMg:
          parsedBlendMgs[idx]?.kind === "number"
            ? parsedBlendMgs[idx].value
            : undefined,
      })),
      water: parsedWater.kind === "number" ? parsedWater.value : undefined,
      anchorIndex,
      dose: parsedDose.kind === "number" ? parsedDose.value : undefined,
      doseUnit,
      syringe,
      dosesPerWeek: parsedFreq.kind === "number" ? parsedFreq.value : undefined,
      substance: showSubstancePicker ? substance : undefined,
    });
    const qs = toQueryString({ mode: "blend", ...blendParams });
    return qs ? `${base}?${qs}` : base;
  }

  function getCopyText(): string | null {
    const shareUrl = buildCurrentShareUrl();
    if (activeMode === "single" && singleResult) {
      return buildReconstitutionCopyText({
        peptideName: matchedPreset?.name ?? initialLabel,
        vialValue: vialText,
        vialUnit,
        waterMl: waterText,
        doseValue: doseText,
        doseUnit,
        result: singleResult,
        shareUrl,
      });
    }
    if (activeMode === "blend" && blendResult) {
      return buildBlendCopyText({
        waterMl: waterText,
        doseValue: doseText,
        doseUnit,
        result: blendResult,
        shareUrl,
      });
    }
    return null;
  }

  const activePresetPillMatches = (preset: PeptideCalculatorPresetDTO) =>
    activeMode === "single" && matchedPreset?.slug === preset.slug;

  const missingList =
    activeMode === "single" ? singleMissingFields : blendMissingFields;

  const urlIssues =
    activeMode === "single" ? parsedSingle.issues : parsedBlend.issues;

  return (
    <section
      data-calculator-root="true"
      aria-label="Reconstitution calculator instrument"
      className="print-card card-surface overflow-hidden p-4 sm:p-6"
    >
      <PrintCardHeader
        toolTitle="Peptide Reconstitution Maths"
        subtitle={
          activeMode === "blend"
            ? "Multi-peptide blend vial calculation"
            : matchedPreset
              ? `Preset reference: ${matchedPreset.name}`
              : initialLabel
                ? `Reference: ${initialLabel}`
                : "Single-vial reconstitution calculation"
        }
      />

      {/* Print-only inputs recap right under card masthead */}
      <div className="print-only mb-4 rounded-lg border border-border bg-paper-2 p-3 font-mono text-[9.5pt] text-ink">
        {activeMode === "single" ? (
          <p>
            Inputs: {vialText} {AMOUNT_UNIT_LABELS[vialUnit]} vial · {waterText}{" "}
            mL water · {doseText} {AMOUNT_UNIT_LABELS[doseUnit]} dose ·{" "}
            {syringe} syringe
            {freqText ? ` · ${freqText} doses/week` : ""}
          </p>
        ) : (
          <p>
            Blend inputs:{" "}
            {blendRows
              .map(
                (r, idx) =>
                  `${r.label || `Peptide ${idx + 1}`} ${r.vialMg} mg${idx === anchorIndex ? " (anchor)" : ""}`,
              )
              .join(" + ")}{" "}
            in {waterText} mL water · {doseText} {AMOUNT_UNIT_LABELS[doseUnit]}{" "}
            anchor dose · {syringe}
          </p>
        )}
      </div>

      {/* Mode toggle + DB per-peptide presets bar */}
      <div className="print-hide space-y-4 border-b border-border-subtle pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-[290px]">
            <SegmentedControl
              label="Calculator mode"
              size="sm"
              value={activeMode}
              onChange={handleModeChange}
              options={[
                { value: "single", label: "Single vial" },
                { value: "blend", label: "Blend (2–4)" },
              ]}
            />
          </div>
          <p className="font-mono text-[12px] text-eyebrow">
            Free entry · shareable URL state
          </p>
        </div>

        {activeMode === "single" && presets.length > 0 ? (
          <div className="space-y-2">
            <p className="eyebrow text-eyebrow">
              Per-peptide presets (free entry always enabled)
            </p>
            <div
              role="group"
              aria-label="Peptide vial presets"
              className="flex flex-wrap gap-1.5"
            >
              {presets.map((preset) => (
                <button
                  key={preset.slug}
                  type="button"
                  aria-pressed={activePresetPillMatches(preset)}
                  onClick={() => handlePresetSelect(preset)}
                  className="pill py-1.5 px-3 text-[13px]"
                >
                  <span>{preset.name}</span>
                  <span className="font-mono text-[11.5px] opacity-80">
                    {preset.vialMg} mg
                  </span>
                </button>
              ))}
            </div>
            {matchedPreset?.notes ? (
              <p className="text-[13px] leading-[1.5] text-eyebrow">
                {matchedPreset.notes}
              </p>
            ) : null}
          </div>
        ) : null}

        {activeMode === "blend" && blendPresets.length > 0 ? (
          <div className="space-y-2">
            <p className="eyebrow text-eyebrow">Published blend presets</p>
            <div
              role="group"
              aria-label="Blend presets"
              className="flex flex-wrap gap-1.5"
            >
              {blendPresets.map((blend) => (
                <button
                  key={blend.slug}
                  type="button"
                  onClick={() => handleBlendPresetSelect(blend)}
                  className="pill py-1.5 px-3 text-[13px]"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{blend.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {urlIssues.length > 0 ? (
          <p
            role="status"
            className="rounded-xl border border-status-research-border bg-status-research-bg px-3 py-2 text-[13px] text-status-research-fg"
          >
            One or more link parameters could not be read and fell back to
            default values. Check the figures below before using them.
          </p>
        ) : null}
      </div>

      {/* Main 2-column clinical instrument grid */}
      <div className="print-card-grid mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,410px)_minmax(0,1fr)] lg:gap-8">
        {/* LEFT COLUMN: Inputs */}
        <div className="print-hide space-y-5">
          {activeMode === "single" ? (
            <InstrumentNumberField
              id="recon-vial"
              label="Vial amount"
              hint="Total peptide in vial"
              value={vialText}
              onChange={(raw) => {
                setDraft({ key: "vial", value: raw });
                if (isPositiveCompleteNumber(raw)) {
                  commitSingleQuery({ vial: raw, peptide: null });
                }
              }}
              placeholder="5"
              error={activeError?.field === "vial" ? activeError.message : undefined}
              unitSlot={
                <InlineUnitSelector
                  label="Vial unit"
                  value={vialUnit}
                  onChange={(unit) => {
                    setDraft(null);
                    commitSingleQuery({ vu: unit, peptide: null });
                  }}
                  options={[
                    { value: "mg", label: "mg" },
                    { value: "iu", label: "IU" },
                  ]}
                />
              }
            />
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13.5px] font-medium text-ink">
                  Peptides in one vial (2–4)
                </span>
                <span className="text-[12px] text-eyebrow">
                  Pick the anchor dose peptide
                </span>
              </div>

              <div className="space-y-2">
                {blendRows.map((row, idx) => {
                  const isAnchor = idx === anchorIndex;
                  return (
                    <div
                      key={idx}
                      className={cn(
                        "rounded-xl border p-2.5 transition-colors",
                        isAnchor
                          ? "border-primary/50 bg-accent-2-tint/35"
                          : "border-border bg-paper-2/60",
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-pressed={isAnchor}
                          onClick={() => {
                            setDraft(null);
                            commitBlendQuery({ anchor: idx });
                          }}
                          className={cn(
                            "rounded-md px-2 py-1 font-mono text-[11.5px] font-medium transition-colors cursor-pointer",
                            isAnchor
                              ? "bg-primary text-white"
                              : "border border-border bg-card text-eyebrow hover:text-ink",
                          )}
                        >
                          {isAnchor ? "Anchor" : "Set anchor"}
                        </button>

                        <input
                          type="text"
                          aria-label={`Peptide ${idx + 1} name`}
                          value={row.label}
                          onChange={(event) => {
                            const val = event.target.value;
                            setDraft({ key: `blend-name-${idx}`, value: val });
                            const nextRows = blendRows.map((r, i) =>
                              i === idx ? { ...r, label: val } : r,
                            );
                            commitBlendQuery({ rows: nextRows });
                          }}
                          placeholder={`Peptide ${idx + 1}`}
                          maxLength={40}
                          className="h-9 min-w-[110px] flex-1 rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink placeholder:text-eyebrow/60"
                        />

                        <div className="flex h-9 w-[112px] items-stretch overflow-hidden rounded-lg border border-input bg-card">
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`Peptide ${idx + 1} vial amount in mg`}
                            value={row.vialMg}
                            onChange={(event) => {
                              const val = event.target.value;
                              setDraft({ key: `blend-mg-${idx}`, value: val });
                              if (isPositiveCompleteNumber(val)) {
                                const nextRows = blendRows.map((r, i) =>
                                  i === idx ? { ...r, vialMg: val } : r,
                                );
                                commitBlendQuery({ rows: nextRows });
                              }
                            }}
                            placeholder="5"
                            className="min-w-0 flex-1 bg-transparent px-2.5 font-mono text-[15px] font-medium text-ink tabular-nums focus:outline-none"
                          />
                          <span className="flex items-center border-l border-border-subtle bg-paper-2 px-2 font-mono text-[12px] text-eyebrow">
                            mg
                          </span>
                        </div>

                        {blendRows.length > MIN_BLEND_PEPTIDES ? (
                          <button
                            type="button"
                            aria-label={`Remove peptide ${idx + 1}`}
                            onClick={() => {
                              setDraft(null);
                              const nextRows = blendRows.filter(
                                (_, i) => i !== idx,
                              );
                              const nextAnchor =
                                anchorIndex >= nextRows.length
                                  ? nextRows.length - 1
                                  : anchorIndex;
                              commitBlendQuery({
                                rows: nextRows,
                                anchor: nextAnchor,
                              });
                            }}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-eyebrow hover:border-status-restricted-border hover:text-status-restricted-fg cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              {blendRows.length < MAX_BLEND_PEPTIDES ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    const nextRows = [
                      ...blendRows,
                      { label: `Peptide ${blendRows.length + 1}`, vialMg: "5" },
                    ];
                    commitBlendQuery({ rows: nextRows });
                  }}
                  className="print-hide inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-1.5 text-[13px] font-medium text-primary hover:border-primary hover:bg-accent-2-tint/30 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add peptide ({blendRows.length}/{MAX_BLEND_PEPTIDES})
                </button>
              ) : null}

              {activeError?.field === "vial" ||
              activeError?.field === "peptides" ? (
                <p role="alert" className="text-[13px] text-status-restricted-fg">
                  {activeError.message}
                </p>
              ) : null}
            </div>
          )}

          {/* Water volume + quick shortcuts */}
          <div className="space-y-2">
            <InstrumentNumberField
              id="recon-water"
              label="Water added"
              hint="Diluent volume"
              value={waterText}
              onChange={(raw) => {
                setDraft({ key: "water", value: raw });
                if (isPositiveCompleteNumber(raw)) {
                  if (activeMode === "single") {
                    commitSingleQuery({ water: raw, peptide: null });
                  } else {
                    commitBlendQuery({ water: raw });
                  }
                }
              }}
              unitLabel="mL"
              placeholder="2"
              error={activeError?.field === "water" ? activeError.message : undefined}
            />
            <div className="print-hide flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11.5px] text-eyebrow">Quick:</span>
              {WATER_SHORTCUTS.map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    if (activeMode === "single") {
                      commitSingleQuery({ water: String(ml), peptide: null });
                    } else {
                      commitBlendQuery({ water: String(ml) });
                    }
                  }}
                  className={cn(
                    "rounded-md border px-2 py-0.5 font-mono text-[12px] transition-colors cursor-pointer",
                    waterText === String(ml)
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-paper-2 text-ink-2 hover:border-primary/40",
                  )}
                >
                  {ml} mL
                </button>
              ))}
            </div>
          </div>

          {/* Target dose + unit toggle */}
          <InstrumentNumberField
            id="recon-dose"
            label={
              activeMode === "blend"
                ? `Target dose (${blendRows[anchorIndex]?.label || `Peptide ${anchorIndex + 1}`})`
                : "Target dose"
            }
            hint="Amount per draw"
            value={doseText}
            onChange={(raw) => {
              setDraft({ key: "dose", value: raw });
              if (isPositiveCompleteNumber(raw)) {
                if (activeMode === "single") {
                  commitSingleQuery({ dose: raw, peptide: null });
                } else {
                  commitBlendQuery({ dose: raw });
                }
              }
            }}
            placeholder="250"
            error={activeError?.field === "dose" ? activeError.message : undefined}
            unitSlot={
              <InlineUnitSelector
                label="Dose unit"
                value={doseUnit}
                onChange={(unit) => {
                  setDraft(null);
                  if (activeMode === "single") {
                    commitSingleQuery({ du: unit, peptide: null });
                  } else {
                    commitBlendQuery({ du: unit });
                  }
                }}
                options={[
                  { value: "mcg", label: "mcg" },
                  { value: "mg", label: "mg" },
                  { value: "iu", label: "IU" },
                ]}
              />
            }
          />

          {/* Conditional substance selector when IU is involved */}
          {showSubstancePicker ? (
            <div className="space-y-1.5 rounded-xl border border-accent-2 bg-accent-2-tint/30 p-3">
              <label
                htmlFor="recon-substance"
                className="block text-[13px] font-medium text-ink"
              >
                Substance (needed when mixing IU with mg/mcg)
              </label>
              <select
                id="recon-substance"
                value={substance ?? "other"}
                onChange={(event) => {
                  const nextSub = event.target.value as IuSubstanceId;
                  setDraft(null);
                  if (activeMode === "single") {
                    commitSingleQuery({ sub: nextSub, peptide: null });
                  } else {
                    commitBlendQuery({ sub: nextSub });
                  }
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
              {activeError?.field === "substance" ? (
                <p role="alert" className="text-[13px] text-status-restricted-fg">
                  {activeError.message}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Syringe barrel selector */}
          <div className="space-y-1.5">
            <span className="block text-[13.5px] font-medium text-ink">
              Syringe barrel size
            </span>
            <SegmentedControl
              label="Syringe barrel size"
              value={syringe}
              onChange={(nextSyr) => {
                setDraft(null);
                if (activeMode === "single") {
                  commitSingleQuery({ syr: nextSyr, peptide: null });
                } else {
                  commitBlendQuery({ syr: nextSyr });
                }
              }}
              options={SYRINGE_TYPES.map((type) => ({
                value: type,
                label: type,
                sublabel: `${SYRINGE_SPECS[type].capacityMl} mL`,
              }))}
            />
          </div>

          {/* Optional frequency for days per vial */}
          <div className="space-y-2 border-t border-border-subtle pt-4">
            <InstrumentNumberField
              id="recon-freq"
              label="Doses per week (optional)"
              hint="Calculates days per vial"
              value={freqText}
              onChange={(raw) => {
                setDraft({ key: "freq", value: raw });
                if (raw.trim() === "") {
                  if (activeMode === "single") {
                    commitSingleQuery({ freq: "", peptide: null });
                  } else {
                    commitBlendQuery({ freq: "" });
                  }
                } else if (isPositiveCompleteNumber(raw)) {
                  if (activeMode === "single") {
                    commitSingleQuery({ freq: raw, peptide: null });
                  } else {
                    commitBlendQuery({ freq: raw });
                  }
                }
              }}
              unitLabel="/ wk"
              placeholder="e.g. 7"
              error={
                activeError?.field === "dosesPerWeek"
                  ? activeError.message
                  : undefined
              }
            />
            <div className="print-hide flex flex-wrap gap-1.5">
              {FREQUENCY_PRESETS.slice(0, 6).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    if (activeMode === "single") {
                      commitSingleQuery({
                        freq: String(preset.dosesPerWeek),
                        peptide: null,
                      });
                    } else {
                      commitBlendQuery({ freq: String(preset.dosesPerWeek) });
                    }
                  }}
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[12px] transition-colors cursor-pointer",
                    freqText === String(preset.dosesPerWeek)
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-paper-2 text-ink-2 hover:border-primary/40",
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Live Result Readout + Syringe + Warnings */}
        <div className="print-card-result flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-paper-2/75 p-4 sm:p-5">
          <div className="space-y-4">
            {activeDrawResult ? (
              <>
                {/* Large primary numeric readout */}
                <div
                  data-calc-result="reconstitution"
                  className="rounded-xl border border-border bg-card p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="eyebrow text-primary">
                      Draw volume ({activeDrawResult.syringe})
                    </span>
                    <span className="font-mono text-[13px] text-eyebrow tabular-nums">
                      {formatCalcNumber(activeDrawResult.mlToDraw, 4)} mL
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <output
                      data-testid="recon-units-output"
                      className="font-mono text-[42px] font-medium leading-none tracking-[-0.03em] text-ink tabular-nums sm:text-[50px]"
                    >
                      {formatCalcNumber(activeDrawResult.unitsToDraw, 2)}
                    </output>
                    <span className="font-mono text-[18px] text-eyebrow">
                      {activeDrawResult.unitsToDraw === 1 ? "unit" : "units"}
                    </span>
                  </div>

                  {/* Secondary metrics grid */}
                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border-subtle pt-4 sm:grid-cols-3">
                    {activeMode === "single" && singleResult ? (
                      <div>
                        <dt className="font-mono text-[11px] uppercase tracking-[0.08em] text-eyebrow">
                          Concentration
                        </dt>
                        <dd className="mt-1 font-mono text-[15px] font-medium text-ink tabular-nums">
                          {singleResult.basis === "iu"
                            ? `${formatCalcNumber(singleResult.concentration.iuPerMl, 2)} IU/mL`
                            : `${formatCalcNumber(singleResult.concentration.mgPerMl, 3)} mg/mL`}
                        </dd>
                        <dd className="font-mono text-[12px] text-eyebrow tabular-nums">
                          {singleResult.basis === "iu"
                            ? `${formatCalcNumber(singleResult.concentration.iuPerUnit, 3)} IU/unit`
                            : `${formatCalcNumber(singleResult.concentration.mcgPerUnit, 2)} mcg/unit`}
                        </dd>
                      </div>
                    ) : null}

                    <div>
                      <dt className="font-mono text-[11px] uppercase tracking-[0.08em] text-eyebrow">
                        Doses per vial
                      </dt>
                      <dd
                        data-testid="recon-doses-output"
                        className="mt-1 font-mono text-[15px] font-medium text-ink tabular-nums"
                      >
                        {formatCalcNumber(
                          activeMode === "single"
                            ? singleResult?.dosesPerVial
                            : blendResult?.dosesPerVial,
                          0,
                        )}{" "}
                        whole
                      </dd>
                      <dd className="text-[12px] text-eyebrow">
                        Rounded down
                      </dd>
                    </div>

                    <div>
                      <dt className="font-mono text-[11px] uppercase tracking-[0.08em] text-eyebrow">
                        Days per vial
                      </dt>
                      <dd className="mt-1 font-mono text-[15px] font-medium text-ink tabular-nums">
                        {(activeMode === "single"
                          ? singleResult?.daysPerVial
                          : blendResult?.daysPerVial) !== null
                          ? `${formatCalcNumber(
                              activeMode === "single"
                                ? singleResult?.daysPerVial
                                : blendResult?.daysPerVial,
                              1,
                            )} days`
                          : "—"}
                      </dd>
                      <dd className="text-[12px] text-eyebrow">
                        {freqText.trim()
                          ? `At ${freqText}/wk`
                          : "Add frequency"}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Blend co-delivered amounts table */}
                {activeMode === "blend" && blendResult ? (
                  <div className="overflow-x-auto rounded-xl border border-border bg-card">
                    <table className="w-full border-collapse text-left text-[13.5px]">
                      <thead>
                        <tr className="border-b border-border bg-paper-2 font-mono text-[11px] uppercase tracking-[0.08em] text-eyebrow">
                          <th className="px-3 py-2 font-medium">Peptide</th>
                          <th className="px-3 py-2 font-medium">Per draw</th>
                          <th className="px-3 py-2 font-medium">Per unit</th>
                          <th className="px-3 py-2 font-medium">Ratio</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {blendResult.components.map((item) => (
                          <tr key={item.index}>
                            <td className="px-3 py-2 font-medium text-ink">
                              <span>
                                {item.label ?? `Peptide ${item.index + 1}`}
                              </span>
                              {item.isAnchor ? (
                                <span className="ml-1.5 rounded bg-accent-2-tint px-1.5 py-0.5 font-mono text-[10.5px] text-primary">
                                  anchor
                                </span>
                              ) : null}
                            </td>
                            <td className="px-3 py-2 font-mono text-ink tabular-nums">
                              {formatCalcNumber(item.deliveredMcg, 2)} mcg
                            </td>
                            <td className="px-3 py-2 font-mono text-eyebrow tabular-nums">
                              {formatCalcNumber(item.mcgPerUnit, 2)} mcg/u
                            </td>
                            <td className="px-3 py-2 font-mono text-eyebrow tabular-nums">
                              {formatCalcNumber(item.ratioToAnchor, 2)}×
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                {/* Syringe Visual (vertical 1:1 on mobile 375px, horizontal on desktop & print) */}
                <SyringeVisual
                  syringeType={activeDrawResult.syringe}
                  units={activeDrawResult.unitsExact}
                  embedded
                  showWarnings={false}
                />

                {/* Inline plain-language warnings */}
                <CalcWarningList
                  warnings={activeDrawResult.warnings}
                  splitDraws={activeDrawResult.splitDraws}
                  roundedOptions={activeDrawResult.roundedOptions}
                  basis={activeDrawResult.basis}
                />
              </>
            ) : activeError ? (
              <div
                role="alert"
                className="rounded-xl border border-status-restricted-border bg-status-restricted-bg p-4 text-[14.5px] leading-[1.55] text-status-restricted-fg"
              >
                <p className="font-medium">Check your inputs</p>
                <p className="mt-1">{activeError.message}</p>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card p-5 text-[14.5px] text-eyebrow">
                Enter {missingList.join(", ")} to calculate syringe units and
                concentration.
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-border-subtle pt-4">
            <CalcActionBar
              getCopyText={getCopyText}
              getShareUrl={buildCurrentShareUrl}
              onReset={handleReset}
              disableCopy={!activeDrawResult}
            />
            <BrowserPrivacyLine />
          </div>
        </div>
      </div>

      <PrintCardFooter />
    </section>
  );
}
