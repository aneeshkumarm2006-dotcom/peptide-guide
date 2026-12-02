import type { SubscriberStatus } from "@/lib/schemas/common";

export interface SubscriberCsvRow {
  email: string;
  status: SubscriberStatus;
  sourcePage?: string | null;
  createdAt: Date | string;
  confirmedAt?: Date | string | null;
  unsubscribedAt?: Date | string | null;
}

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Escapes one RFC 4180 CSV cell and neutralizes spreadsheet formula injection
 * (`=`, `+`, `-`, `@`, tab, CR) so exported CSVs are safe to open in Excel/Sheets.
 */
export function escapeCsvCell(rawValue: string | null | undefined): string {
  const value = rawValue ?? "";
  const safe = FORMULA_PREFIX_REGEX.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function formatCsvTimestamp(value: Date | string | null | undefined): string {
  if (!value) return "";
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

export function formatSubscribersCsv(rows: readonly SubscriberCsvRow[]): string {
  const header = [
    "email",
    "status",
    "sourcePage",
    "createdAt",
    "confirmedAt",
    "unsubscribedAt",
  ].join(",");

  const lines = rows.map((row) =>
    [
      escapeCsvCell(row.email),
      escapeCsvCell(row.status),
      escapeCsvCell(row.sourcePage ?? ""),
      escapeCsvCell(formatCsvTimestamp(row.createdAt)),
      escapeCsvCell(formatCsvTimestamp(row.confirmedAt)),
      escapeCsvCell(formatCsvTimestamp(row.unsubscribedAt)),
    ].join(","),
  );

  return [header, ...lines].join("\r\n");
}
