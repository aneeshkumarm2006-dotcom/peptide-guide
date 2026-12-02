import type {
  LegalStatus,
  RegulatoryChangeLogItem,
} from "@/lib/schemas/index";

export interface TrackedRegulatoryStatusSnapshot {
  legalStatus: LegalStatus;
  fdaStatus: string;
  compounding503A: string;
  compounding503B: string;
  rxRequired: boolean;
  wadaStatus: string;
  sourceUrl: string;
}

const TRACKED_STATUS_FIELDS: ReadonlyArray<{
  key: Exclude<keyof TrackedRegulatoryStatusSnapshot, "sourceUrl">;
  label: string;
}> = [
  { key: "legalStatus", label: "legal status" },
  { key: "fdaStatus", label: "regulatory status detail" },
  { key: "compounding503A", label: "503A status" },
  { key: "compounding503B", label: "503B status" },
  { key: "rxRequired", label: "prescription requirement" },
  { key: "wadaStatus", label: "WADA status" },
];

function formatTrackedValue(value: string | boolean): string {
  if (typeof value === "boolean") {
    return value ? "Prescription required" : "No prescription required";
  }
  return value.trim();
}

function sameUtcDay(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

/**
 * Compares the previous saved regulatory record against incoming edits and
 * automatically appends `changeLog` entries for every tracked status field
 * that changed, skipping exact duplicates already logged for the same UTC day.
 */
export function appendRegulatoryStatusChanges(
  previous: TrackedRegulatoryStatusSnapshot,
  next: TrackedRegulatoryStatusSnapshot,
  existingChangeLog: readonly RegulatoryChangeLogItem[],
  now = new Date(),
): {
  changeLog: RegulatoryChangeLogItem[];
  appended: RegulatoryChangeLogItem[];
} {
  const appended: RegulatoryChangeLogItem[] = [];

  for (const field of TRACKED_STATUS_FIELDS) {
    const prevValue = formatTrackedValue(previous[field.key]);
    const nextValue = formatTrackedValue(next[field.key]);

    if (prevValue === nextValue) {
      continue;
    }

    const alreadyLoggedToday = existingChangeLog.some(
      (entry) =>
        entry.field === field.key &&
        entry.from.trim() === prevValue &&
        entry.to.trim() === nextValue &&
        sameUtcDay(entry.date, now),
    );

    if (alreadyLoggedToday) {
      continue;
    }

    appended.push({
      date: now,
      field: field.key,
      from: prevValue,
      to: nextValue,
      sourceUrl: next.sourceUrl.trim(),
      summary: `Updated ${field.label} from "${prevValue}" to "${nextValue}".`,
    });
  }

  return {
    changeLog: [...existingChangeLog, ...appended],
    appended,
  };
}

/**
 * Lightweight client-side helper to show an informational banner when any
 * tracked status field differs from the last saved snapshot.
 */
export function listChangedRegulatoryFields(
  previous: TrackedRegulatoryStatusSnapshot | null | undefined,
  current: TrackedRegulatoryStatusSnapshot,
): string[] {
  if (!previous) return [];
  const changed: string[] = [];
  for (const field of TRACKED_STATUS_FIELDS) {
    if (
      formatTrackedValue(previous[field.key]) !==
      formatTrackedValue(current[field.key])
    ) {
      changed.push(field.label);
    }
  }
  return changed;
}
