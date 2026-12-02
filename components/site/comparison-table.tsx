"use client";

import { useMemo, type ReactNode } from "react";
import { DataTable, type DataTableColumnDef } from "@/components/site/data-table";

export interface ComparisonSubject {
  key: string;
  label: string;
  sublabel?: string;
}

export interface ComparisonRow {
  metric: string;
  values: Record<string, ReactNode>;
}

export interface ComparisonTableProps {
  subjects: readonly ComparisonSubject[];
  rows: ComparisonRow[];
  metricHeading?: string;
  caption?: string;
  className?: string;
}

/**
 * Side-by-side comparison table built on TanStack Table.
 * Pins the metric column on narrow viewports so values scroll sideways cleanly.
 */
export function ComparisonTable({
  subjects,
  rows,
  metricHeading = "Feature",
  caption = "Side-by-side compound comparison",
  className,
}: ComparisonTableProps) {
  const columns = useMemo<DataTableColumnDef<ComparisonRow>[]>(() => {
    const metricCol: DataTableColumnDef<ComparisonRow> = {
      accessorKey: "metric",
      header: metricHeading,
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-medium text-ink">{row.original.metric}</span>
      ),
    };

    const subjectCols: DataTableColumnDef<ComparisonRow>[] = subjects.map(
      (subject) => ({
        id: subject.key,
        enableSorting: false,
        header: () => (
          <div className="flex flex-col gap-0.5 normal-case tracking-normal">
            <span className="font-sans text-[14px] font-semibold text-ink">
              {subject.label}
            </span>
            {subject.sublabel ? (
              <span className="font-mono text-[11px] font-normal text-eyebrow">
                {subject.sublabel}
              </span>
            ) : null}
          </div>
        ),
        cell: ({ row }) => (
          <div className="min-w-[165px] text-[14px] leading-[1.5] text-ink-2">
            {row.original.values[subject.key] ?? "—"}
          </div>
        ),
      }),
    );

    return [metricCol, ...subjectCols];
  }, [metricHeading, subjects]);

  return (
    <DataTable
      data={rows}
      columns={columns}
      caption={caption}
      stickyFirstColumn
      className={className}
    />
  );
}
