export type SyringeType = "U-100" | "U-50" | "U-30";

export interface SyringeSpec {
  type: SyringeType;
  label: string;
  capacityUnits: number;
  capacityMl: number;
  /** Spacing between consecutive tick marks in insulin units. */
  minorStep: number;
  /** Optional intermediate tick length step (e.g. every 5 units on a U-50). */
  mediumStep: number | null;
  /** Spacing between major numbered tick marks in insulin units. */
  majorStep: number;
}

export type SyringeTickKind = "major" | "medium" | "minor";

export interface SyringeTick {
  unit: number;
  kind: SyringeTickKind;
  /** Normalized 0..1 position along the graduated barrel scale. */
  ratio: number;
  /** Numeric label printed at major ticks (undefined for non-major ticks). */
  label?: string;
}

export interface SyringeFillState {
  spec: SyringeSpec;
  requestedUnits: number;
  clampedUnits: number;
  /** Normalized 0..1 position along the graduated barrel scale. */
  fillRatio: number;
  /** Actual requested volume in mL (100 insulin units = 1.0 mL). */
  volumeMl: number;
  /** Clamped drawn volume in mL shown in the barrel. */
  drawnVolumeMl: number;
  isInvalid: boolean;
  isOverCapacity: boolean;
  /** Warning threshold per PRD §8: under 2 units is hard to draw accurately. */
  isLowVolume: boolean;
  accessibleLabel: string;
}

export const SYRINGE_SPECS: Readonly<Record<SyringeType, SyringeSpec>> = {
  "U-100": {
    type: "U-100",
    label: "U-100 (1 mL)",
    capacityUnits: 100,
    capacityMl: 1.0,
    minorStep: 2,
    mediumStep: null,
    majorStep: 10,
  },
  "U-50": {
    type: "U-50",
    label: "U-50 (0.5 mL)",
    capacityUnits: 50,
    capacityMl: 0.5,
    minorStep: 1,
    mediumStep: 5,
    majorStep: 10,
  },
  "U-30": {
    type: "U-30",
    label: "U-30 (0.3 mL)",
    capacityUnits: 30,
    capacityMl: 0.3,
    minorStep: 1,
    mediumStep: null,
    majorStep: 5,
  },
};

export function getSyringeSpec(type: SyringeType): SyringeSpec {
  return SYRINGE_SPECS[type];
}

export function getSyringeTicks(type: SyringeType): SyringeTick[] {
  const spec = SYRINGE_SPECS[type];
  const ticks: SyringeTick[] = [];
  const stepCount = Math.round(spec.capacityUnits / spec.minorStep);

  for (let index = 0; index <= stepCount; index += 1) {
    const unit = Number((index * spec.minorStep).toFixed(4));
    const isMajor = unit % spec.majorStep === 0;
    const isMedium =
      !isMajor && spec.mediumStep !== null && unit % spec.mediumStep === 0;
    const kind: SyringeTickKind = isMajor
      ? "major"
      : isMedium
        ? "medium"
        : "minor";

    ticks.push({
      unit,
      kind,
      ratio: unit / spec.capacityUnits,
      label: isMajor && unit > 0 ? String(unit) : undefined,
    });
  }

  return ticks;
}

export function formatUnits(units: number): string {
  if (!Number.isFinite(units)) return "0";
  const rounded = Math.round(units * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatMl(ml: number): string {
  if (!Number.isFinite(ml) || ml <= 0) return "0 mL";
  if (ml >= 1) return `${Number(ml.toFixed(2))} mL`;
  return `${Number(ml.toFixed(3))} mL`;
}

export function getSyringeFillState(
  type: SyringeType,
  units: number,
): SyringeFillState {
  const spec = SYRINGE_SPECS[type];
  const isInvalid = !Number.isFinite(units) || units < 0;
  const safeRequested = isInvalid ? 0 : units;
  const isOverCapacity = safeRequested > spec.capacityUnits;
  const isLowVolume = safeRequested > 0 && safeRequested < 2;
  const clampedUnits = Math.min(Math.max(safeRequested, 0), spec.capacityUnits);
  const fillRatio = clampedUnits / spec.capacityUnits;
  // Standard U-100 insulin concentration scale: 100 units = 1.0 mL across U-100, U-50, and U-30 barrels.
  const volumeMl = safeRequested / 100;
  const drawnVolumeMl = clampedUnits / 100;

  let accessibleLabel: string;
  if (isInvalid) {
    accessibleLabel = `${spec.type} insulin syringe (${spec.capacityMl} mL / ${spec.capacityUnits} units capacity), empty`;
  } else if (isOverCapacity) {
    accessibleLabel = `${spec.type} insulin syringe (${spec.capacityMl} mL / ${spec.capacityUnits} units capacity): requested ${formatUnits(safeRequested)} units exceeds barrel capacity of ${spec.capacityUnits} units`;
  } else if (safeRequested === 0) {
    accessibleLabel = `${spec.type} insulin syringe (${spec.capacityMl} mL / ${spec.capacityUnits} units capacity), filled to 0 units`;
  } else {
    accessibleLabel = `${spec.type} insulin syringe (${spec.capacityMl} mL / ${spec.capacityUnits} units capacity) filled to ${formatUnits(safeRequested)} units (${formatMl(volumeMl)})`;
  }

  return {
    spec,
    requestedUnits: safeRequested,
    clampedUnits,
    fillRatio,
    volumeMl,
    drawnVolumeMl,
    isInvalid,
    isOverCapacity,
    isLowVolume,
    accessibleLabel,
  };
}
