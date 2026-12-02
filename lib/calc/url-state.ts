import {
  MAX_BLEND_PEPTIDES,
  MIN_BLEND_PEPTIDES,
} from "./blend";
import { SYRINGE_TYPES } from "./reconstitution";
import { roundSig } from "./rounding";
import type { SyringeType } from "./syringe";
import {
  AMOUNT_UNITS,
  IU_SUBSTANCE_IDS,
  VIAL_UNITS,
  type AmountUnit,
  type IuSubstanceId,
  type VialUnit,
} from "./units";

/**
 * Shareable URLs: calculator state to and from query-string params.
 *
 * Plain functions over `URLSearchParams` or a Next.js `searchParams` object, so
 * the `nuqs` layer can use them without this folder knowing about React. Values
 * that equal a default are left out of the URL. Anything that fails to parse is
 * dropped and reported in `issues`, so a mangled link falls back to blanks
 * instead of crashing.
 */

export type ParamSource =
  | URLSearchParams
  | Readonly<Record<string, string | readonly string[] | undefined>>;

export type ParseIssueReason =
  | "invalid-number"
  | "invalid-option"
  | "too-many-peptides";

export interface ParseIssue {
  param: string;
  value: string;
  reason: ParseIssueReason;
}

export interface ParseOutcome<T> {
  state: T;
  issues: ParseIssue[];
}

const MAX_LABEL_LENGTH = 40;
const MAX_PARAM_NUMBER = 1_000_000_000;
const NUMBER_PATTERN = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
/** Letters, digits, space and a few joiners. Commas are excluded: they separate list items. */
const DISALLOWED_LABEL_CHARS = /[^\p{L}\p{N} .+_()/-]/gu;

// ---------- state shapes (blank fields are undefined) ----------

export interface ReconstitutionState {
  vial?: number;
  vialUnit: VialUnit;
  water?: number;
  dose?: number;
  doseUnit: AmountUnit;
  syringe: SyringeType;
  dosesPerWeek?: number;
  substance?: IuSubstanceId;
}

export interface DoseToUnitsState {
  dose?: number;
  doseUnit: AmountUnit;
  concentration?: number;
  /** Per mL. */
  concentrationUnit: AmountUnit;
  syringe: SyringeType;
  substance?: IuSubstanceId;
}

export interface ConverterState {
  value?: number;
  from: AmountUnit;
  to: AmountUnit;
  substance?: IuSubstanceId;
}

export interface BlendPeptideState {
  label?: string;
  vialMg?: number;
}

export interface BlendState {
  /** Always 2 to 4 entries; blank entries are `{}`. */
  peptides: BlendPeptideState[];
  water?: number;
  anchorIndex: number;
  dose?: number;
  doseUnit: AmountUnit;
  syringe: SyringeType;
  dosesPerWeek?: number;
  substance?: IuSubstanceId;
}

export const DEFAULT_RECONSTITUTION_STATE: Readonly<ReconstitutionState> = {
  vialUnit: "mg",
  doseUnit: "mcg",
  syringe: "U-100",
};

export const DEFAULT_DOSE_TO_UNITS_STATE: Readonly<DoseToUnitsState> = {
  doseUnit: "mcg",
  concentrationUnit: "mg",
  syringe: "U-100",
};

export const DEFAULT_CONVERTER_STATE: Readonly<ConverterState> = {
  from: "mcg",
  to: "mg",
};

// ---------- reading ----------

function read(source: ParamSource, key: string): string | undefined {
  const raw: string | readonly string[] | null | undefined =
    source instanceof URLSearchParams ? source.get(key) : source[key];
  const first = typeof raw === "string" ? raw : raw?.[0];
  return first === undefined || first === "" ? undefined : first;
}

function parseNumber(raw: string): number | undefined {
  if (!NUMBER_PATTERN.test(raw)) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 && value <= MAX_PARAM_NUMBER
    ? value
    : undefined;
}

function readNumber(
  source: ParamSource,
  key: string,
  issues: ParseIssue[],
): number | undefined {
  const raw = read(source, key);
  if (raw === undefined) return undefined;
  const value = parseNumber(raw);
  if (value === undefined) {
    issues.push({ param: key, value: raw, reason: "invalid-number" });
  }
  return value;
}

function readOption<T extends string>(
  source: ParamSource,
  key: string,
  allowed: readonly T[],
  fallback: T,
  issues: ParseIssue[],
): T;
function readOption<T extends string>(
  source: ParamSource,
  key: string,
  allowed: readonly T[],
  fallback: undefined,
  issues: ParseIssue[],
): T | undefined;
function readOption<T extends string>(
  source: ParamSource,
  key: string,
  allowed: readonly T[],
  fallback: T | undefined,
  issues: ParseIssue[],
): T | undefined {
  const raw = read(source, key);
  if (raw === undefined) return fallback;
  const match = allowed.find((option) => option === raw);
  if (match === undefined) {
    issues.push({ param: key, value: raw, reason: "invalid-option" });
    return fallback;
  }
  return match;
}

/** Trims, strips unsupported characters, caps the length. Empty becomes undefined. */
export function cleanLabel(label: string | undefined): string | undefined {
  if (label === undefined) return undefined;
  const cleaned = label
    .replace(DISALLOWED_LABEL_CHARS, "")
    .trim()
    .slice(0, MAX_LABEL_LENGTH)
    .trim();
  return cleaned === "" ? undefined : cleaned;
}

// ---------- writing ----------

type Entry = readonly [string, string | undefined];

function formatNumber(value: number | undefined): string | undefined {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return String(roundSig(value, 12));
}

function notDefault<T extends string>(value: T, fallback: T): string | undefined {
  return value === fallback ? undefined : value;
}

function compact(entries: readonly Entry[]): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (value !== undefined) params[key] = value;
  }
  return params;
}

/** Converts a param record to `URLSearchParams`. */
export function toSearchParams(params: Record<string, string>): URLSearchParams {
  return new URLSearchParams(params);
}

/** Query string without the leading "?". Empty when there is nothing to share. */
export function toQueryString(params: Record<string, string>): string {
  return toSearchParams(params).toString();
}

// ---------- reconstitution ----------

export function serializeReconstitutionState(
  state: ReconstitutionState,
): Record<string, string> {
  const defaults = DEFAULT_RECONSTITUTION_STATE;
  return compact([
    ["vial", formatNumber(state.vial)],
    ["vu", notDefault(state.vialUnit, defaults.vialUnit)],
    ["water", formatNumber(state.water)],
    ["dose", formatNumber(state.dose)],
    ["du", notDefault(state.doseUnit, defaults.doseUnit)],
    ["syr", notDefault(state.syringe, defaults.syringe)],
    ["freq", formatNumber(state.dosesPerWeek)],
    ["sub", state.substance],
  ]);
}

export function parseReconstitutionState(
  source: ParamSource,
): ParseOutcome<ReconstitutionState> {
  const issues: ParseIssue[] = [];
  const defaults = DEFAULT_RECONSTITUTION_STATE;
  const state: ReconstitutionState = {
    vial: readNumber(source, "vial", issues),
    vialUnit: readOption(source, "vu", VIAL_UNITS, defaults.vialUnit, issues),
    water: readNumber(source, "water", issues),
    dose: readNumber(source, "dose", issues),
    doseUnit: readOption(source, "du", AMOUNT_UNITS, defaults.doseUnit, issues),
    syringe: readOption(source, "syr", SYRINGE_TYPES, defaults.syringe, issues),
    dosesPerWeek: readNumber(source, "freq", issues),
    substance: readOption(source, "sub", IU_SUBSTANCE_IDS, undefined, issues),
  };
  return { state, issues };
}

// ---------- dose to units ----------

export function serializeDoseToUnitsState(
  state: DoseToUnitsState,
): Record<string, string> {
  const defaults = DEFAULT_DOSE_TO_UNITS_STATE;
  return compact([
    ["dose", formatNumber(state.dose)],
    ["du", notDefault(state.doseUnit, defaults.doseUnit)],
    ["conc", formatNumber(state.concentration)],
    ["cu", notDefault(state.concentrationUnit, defaults.concentrationUnit)],
    ["syr", notDefault(state.syringe, defaults.syringe)],
    ["sub", state.substance],
  ]);
}

export function parseDoseToUnitsState(
  source: ParamSource,
): ParseOutcome<DoseToUnitsState> {
  const issues: ParseIssue[] = [];
  const defaults = DEFAULT_DOSE_TO_UNITS_STATE;
  const state: DoseToUnitsState = {
    dose: readNumber(source, "dose", issues),
    doseUnit: readOption(source, "du", AMOUNT_UNITS, defaults.doseUnit, issues),
    concentration: readNumber(source, "conc", issues),
    concentrationUnit: readOption(
      source,
      "cu",
      AMOUNT_UNITS,
      defaults.concentrationUnit,
      issues,
    ),
    syringe: readOption(source, "syr", SYRINGE_TYPES, defaults.syringe, issues),
    substance: readOption(source, "sub", IU_SUBSTANCE_IDS, undefined, issues),
  };
  return { state, issues };
}

// ---------- unit converter ----------

export function serializeConverterState(
  state: ConverterState,
): Record<string, string> {
  const defaults = DEFAULT_CONVERTER_STATE;
  return compact([
    ["v", formatNumber(state.value)],
    ["from", notDefault(state.from, defaults.from)],
    ["to", notDefault(state.to, defaults.to)],
    ["sub", state.substance],
  ]);
}

export function parseConverterState(
  source: ParamSource,
): ParseOutcome<ConverterState> {
  const issues: ParseIssue[] = [];
  const defaults = DEFAULT_CONVERTER_STATE;
  const state: ConverterState = {
    value: readNumber(source, "v", issues),
    from: readOption(source, "from", AMOUNT_UNITS, defaults.from, issues),
    to: readOption(source, "to", AMOUNT_UNITS, defaults.to, issues),
    substance: readOption(source, "sub", IU_SUBSTANCE_IDS, undefined, issues),
  };
  return { state, issues };
}

// ---------- blend ----------

export function serializeBlendState(state: BlendState): Record<string, string> {
  const defaults = DEFAULT_RECONSTITUTION_STATE;
  const peptides = state.peptides.slice(0, MAX_BLEND_PEPTIDES);
  const labels = peptides.map((peptide) => cleanLabel(peptide.label));
  const hasMasses = peptides.some((peptide) => peptide.vialMg !== undefined);
  return compact([
    [
      "pep",
      hasMasses || peptides.length !== MIN_BLEND_PEPTIDES
        ? peptides.map((peptide) => formatNumber(peptide.vialMg) ?? "").join(",")
        : undefined,
    ],
    [
      "names",
      labels.some((label) => label !== undefined)
        ? labels.map((label) => label ?? "").join(",")
        : undefined,
    ],
    ["water", formatNumber(state.water)],
    ["anchor", state.anchorIndex === 0 ? undefined : String(state.anchorIndex)],
    ["dose", formatNumber(state.dose)],
    ["du", notDefault(state.doseUnit, defaults.doseUnit)],
    ["syr", notDefault(state.syringe, defaults.syringe)],
    ["freq", formatNumber(state.dosesPerWeek)],
    ["sub", state.substance],
  ]);
}

export function parseBlendState(source: ParamSource): ParseOutcome<BlendState> {
  const issues: ParseIssue[] = [];
  const defaults = DEFAULT_RECONSTITUTION_STATE;

  const rawMasses = read(source, "pep")?.split(",") ?? [];
  const rawNames = read(source, "names")?.split(",") ?? [];
  const wanted = Math.max(rawMasses.length, rawNames.length);
  if (wanted > MAX_BLEND_PEPTIDES) {
    issues.push({
      param: rawMasses.length >= rawNames.length ? "pep" : "names",
      value: String(wanted),
      reason: "too-many-peptides",
    });
  }
  const count = Math.min(Math.max(wanted, MIN_BLEND_PEPTIDES), MAX_BLEND_PEPTIDES);

  const peptides: BlendPeptideState[] = [];
  for (let index = 0; index < count; index += 1) {
    const rawMass = rawMasses[index] ?? "";
    let vialMg: number | undefined;
    if (rawMass !== "") {
      vialMg = parseNumber(rawMass);
      if (vialMg === undefined) {
        issues.push({ param: "pep", value: rawMass, reason: "invalid-number" });
      }
    }
    peptides.push({ label: cleanLabel(rawNames[index]), vialMg });
  }

  let anchorIndex = 0;
  const rawAnchor = read(source, "anchor");
  if (rawAnchor !== undefined) {
    const parsed = Number(rawAnchor);
    if (/^\d+$/.test(rawAnchor) && parsed < count) {
      anchorIndex = parsed;
    } else {
      issues.push({ param: "anchor", value: rawAnchor, reason: "invalid-option" });
    }
  }

  const state: BlendState = {
    peptides,
    water: readNumber(source, "water", issues),
    anchorIndex,
    dose: readNumber(source, "dose", issues),
    doseUnit: readOption(source, "du", AMOUNT_UNITS, defaults.doseUnit, issues),
    syringe: readOption(source, "syr", SYRINGE_TYPES, defaults.syringe, issues),
    dosesPerWeek: readNumber(source, "freq", issues),
    substance: readOption(source, "sub", IU_SUBSTANCE_IDS, undefined, issues),
  };
  return { state, issues };
}
