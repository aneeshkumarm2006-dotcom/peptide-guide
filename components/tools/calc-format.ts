import {
  AMOUNT_UNIT_LABELS,
  type AmountUnit,
  type BlendResult,
  type ConversionResult,
  type DoseToUnitsResult,
  type ReconstitutionResult,
  type VialUnit,
} from "@/lib/calc";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** "2026-12-31" becomes "31 Dec 2026". Anything else comes back unchanged. */
export function formatIsoDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const month = MONTHS_SHORT[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : iso;
}

/** Deterministic US-locale numeric formatting (safe for SSR + hydration). */
export function formatCalcNumber(
  value: number | null | undefined,
  maxFractionDigits = 4,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return value.toLocaleString("en-US", {
    maximumFractionDigits: maxFractionDigits,
  });
}

export type ParsedRawNumber =
  | { kind: "empty" }
  | { kind: "number"; value: number };

/**
 * Parses a text input string for `lib/calc`.
 * Empty strings stay empty (prompt state). Non-empty non-numeric text returns
 * `Number.NaN` so `lib/calc` emits its standard typed `not-a-number` error.
 */
export function parseRawNumberInput(raw: string): ParsedRawNumber {
  const trimmed = raw.trim();
  if (trimmed === "") return { kind: "empty" };
  const parsed = Number(trimmed);
  return { kind: "number", value: parsed };
}

/** Parses shortcode strings like "250mcg", "0.5 mg", "4iu", or "250". */
export function parseShortcodeAmount(
  raw: string | number | undefined,
  fallbackValue: string,
  fallbackUnit: AmountUnit = "mcg",
): { valueText: string; unit: AmountUnit } {
  if (raw === undefined || raw === null) {
    return { valueText: fallbackValue, unit: fallbackUnit };
  }
  if (typeof raw === "number") {
    return {
      valueText: Number.isFinite(raw) ? String(raw) : fallbackValue,
      unit: fallbackUnit,
    };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { valueText: fallbackValue, unit: fallbackUnit };

  const match = /^([0-9]*\.?[0-9]+)\s*(mcg|mg|iu)?$/i.exec(trimmed);
  if (!match) {
    return { valueText: fallbackValue, unit: fallbackUnit };
  }

  const numPart = match[1] ?? fallbackValue;
  const unitRaw = match[2]?.toLowerCase();
  const unit: AmountUnit =
    unitRaw === "mg" || unitRaw === "mcg" || unitRaw === "iu"
      ? unitRaw
      : fallbackUnit;

  return { valueText: numPart, unit };
}

/** Turns a slug like "bpc-157" or "semaglutide" into a readable fallback title. */
export function formatPeptideSlugLabel(slug: string): string {
  const known: Record<string, string> = {
    "bpc-157": "BPC-157",
    "tb-500": "TB-500",
    "ghk-cu": "GHK-Cu",
    "cjc-1295": "CJC-1295",
    "mk-677": "MK-677",
    "nad-plus": "NAD+",
    "pt-141": "PT-141",
    "aod-9604": "AOD-9604",
    "mots-c": "MOTS-c",
    "ss-31": "SS-31",
    "ll-37": "LL-37",
    kpv: "KPV",
    dsip: "DSIP",
    hgh: "HGH",
    hcg: "hCG",
  };
  const lower = slug.trim().toLowerCase();
  if (known[lower]) return known[lower];
  return slug
    .trim()
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function buildReconstitutionCopyText(params: {
  peptideName?: string;
  vialValue: string;
  vialUnit: VialUnit;
  waterMl: string;
  doseValue: string;
  doseUnit: AmountUnit;
  result: ReconstitutionResult;
  shareUrl?: string;
}): string {
  const { result } = params;
  const concLine =
    result.basis === "iu"
      ? `${formatCalcNumber(result.concentration.iuPerMl)} IU/mL (${formatCalcNumber(result.concentration.iuPerUnit)} IU per unit)`
      : `${formatCalcNumber(result.concentration.mgPerMl)} mg/mL (${formatCalcNumber(result.concentration.mcgPerMl)} mcg/mL · ${formatCalcNumber(result.concentration.mcgPerUnit)} mcg per unit)`;

  const lines = [
    `My Peptide Guide — Reconstitution Maths${params.peptideName ? ` (${params.peptideName})` : ""}`,
    `Inputs: ${params.vialValue} ${AMOUNT_UNIT_LABELS[params.vialUnit]} vial · ${params.waterMl} mL water · ${params.doseValue} ${AMOUNT_UNIT_LABELS[params.doseUnit]} dose · ${result.syringe} syringe`,
    `Draw: ${formatCalcNumber(result.unitsToDraw)} units (${formatCalcNumber(result.mlToDraw)} mL)`,
    `Concentration: ${concLine}`,
    `Whole doses per vial: ${formatCalcNumber(result.dosesPerVial, 0)}${result.daysPerVial !== null ? ` (${formatCalcNumber(result.daysPerVial, 1)} days at selected frequency)` : ""}`,
  ];

  for (const warning of result.warnings) {
    lines.push(`Note: ${warning.message}`);
  }
  if (params.shareUrl) {
    lines.push(`Link: ${params.shareUrl}`);
  }
  lines.push("Maths, not prescriptions. Educational reference only — not medical advice.");
  return lines.join("\n");
}

export function buildBlendCopyText(params: {
  waterMl: string;
  doseValue: string;
  doseUnit: AmountUnit;
  result: BlendResult;
  shareUrl?: string;
}): string {
  const { result } = params;
  const componentLines = result.components.map((component, idx) => {
    const name = component.label || `Peptide ${idx + 1}`;
    const anchorTag = component.isAnchor ? " [anchor]" : "";
    return `  - ${name}${anchorTag}: ${formatCalcNumber(component.vialMg)} mg in vial → ${formatCalcNumber(component.deliveredMcg)} mcg (${formatCalcNumber(component.deliveredMg)} mg) per draw`;
  });

  const lines = [
    "My Peptide Guide — Blend Reconstitution Maths",
    `Water: ${params.waterMl} mL · Anchor dose: ${params.doseValue} ${AMOUNT_UNIT_LABELS[params.doseUnit]} · ${result.syringe} syringe`,
    `Draw: ${formatCalcNumber(result.unitsToDraw)} units (${formatCalcNumber(result.mlToDraw)} mL)`,
    `Whole doses per vial: ${formatCalcNumber(result.dosesPerVial, 0)}${result.daysPerVial !== null ? ` (${formatCalcNumber(result.daysPerVial, 1)} days)` : ""}`,
    "Delivered per draw:",
    ...componentLines,
  ];

  for (const warning of result.warnings) {
    lines.push(`Note: ${warning.message}`);
  }
  if (params.shareUrl) {
    lines.push(`Link: ${params.shareUrl}`);
  }
  lines.push("Maths, not prescriptions. Educational reference only — not medical advice.");
  return lines.join("\n");
}

export function buildDoseToUnitsCopyText(params: {
  doseValue: string;
  doseUnit: AmountUnit;
  concValue: string;
  concUnit: AmountUnit;
  result: DoseToUnitsResult;
  shareUrl?: string;
}): string {
  const { result } = params;
  const perUnit =
    result.basis === "iu"
      ? `${formatCalcNumber(result.concentration.iuPerUnit)} IU per unit`
      : `${formatCalcNumber(result.concentration.mcgPerUnit)} mcg per unit`;

  const lines = [
    "My Peptide Guide — Dose-to-Units Maths",
    `Inputs: ${params.doseValue} ${AMOUNT_UNIT_LABELS[params.doseUnit]} dose · ${params.concValue} ${AMOUNT_UNIT_LABELS[params.concUnit]}/mL · ${result.syringe} syringe`,
    `Draw: ${formatCalcNumber(result.unitsToDraw)} units (${formatCalcNumber(result.mlToDraw)} mL · ${perUnit})`,
  ];

  for (const warning of result.warnings) {
    lines.push(`Note: ${warning.message}`);
  }
  if (params.shareUrl) {
    lines.push(`Link: ${params.shareUrl}`);
  }
  lines.push("Maths, not prescriptions. Educational reference only — not medical advice.");
  return lines.join("\n");
}

export function buildConverterCopyText(params: {
  inputValue: string;
  result: ConversionResult;
  substanceLabel?: string;
  shareUrl?: string;
}): string {
  const { result } = params;
  const fromLabel = AMOUNT_UNIT_LABELS[result.from];
  const toLabel = AMOUNT_UNIT_LABELS[result.to];
  const lines = [
    "My Peptide Guide — Unit Conversion",
    params.substanceLabel ? `Substance: ${params.substanceLabel}` : null,
    result.status === "ok" && result.value !== null
      ? `Result: ${params.inputValue} ${fromLabel} = ${formatCalcNumber(result.value, 6)} ${toLabel}`
      : `Result: No fixed conversion from ${fromLabel} to ${toLabel}`,
    result.factorText ? `Factor: ${result.factorText}` : null,
    ...result.notes.map((note) => `Note: ${note}`),
    params.shareUrl ? `Link: ${params.shareUrl}` : null,
    "Maths, not prescriptions. Educational reference only — not medical advice.",
  ].filter((line): line is string => Boolean(line));

  return lines.join("\n");
}
