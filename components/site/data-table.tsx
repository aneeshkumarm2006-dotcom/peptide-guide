"use client";

import { useState, type ReactNode } from "react";
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFns,
  flexRender,
  globalFilteringFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnFiltersState,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns,
  sortFns,
});

export type DataTableFeatures = typeof dataTableFeatures;

export type DataTableColumnDef<TData extends RowData> = ColumnDef<
  DataTableFeatures,
  TData,
  // TanStack ColumnDef value type varies per column in heterogeneous arrays.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any
>;

export interface DataTableProps<TData extends RowData> {
  data: TData[];
  columns: DataTableColumnDef<TData>[];
  caption: string;
  stickyFirstColumn?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  initialSorting?: SortingState;
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: (
    updater:
      | ColumnFiltersState
      | ((prev: ColumnFiltersState) => ColumnFiltersState),
  ) => void;
  emptyMessage?: string;
  className?: string;
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  caption,
  stickyFirstColumn = true,
  searchable = false,
  searchPlaceholder = "Filter rows…",
  toolbar,
  initialSorting = [],
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange,
  emptyMessage = "No matching entries.",
  className,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [globalFilter, setGlobalFilter] = useState("");
  const [internalColumnFilters, setInternalColumnFilters] =
    useState<ColumnFiltersState>([]);

  const columnFilters = controlledColumnFilters ?? internalColumnFilters;
  const handleColumnFiltersChange =
    onColumnFiltersChange ?? setInternalColumnFilters;

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
    state: {
      sorting,
      globalFilter,
      columnFilters,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: handleColumnFiltersChange,
  });

  const rows = table.getRowModel().rows;

  return (
    <div className={cn("space-y-3", className)}>
      {searchable || toolbar ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {searchable ? (
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-eyebrow"
                aria-hidden="true"
              />
              <input
                type="search"
                value={globalFilter}
                onChange={(event) => setGlobalFilter(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-10 w-full rounded-full border border-input bg-card pl-10 pr-4 text-[14.5px] text-ink placeholder:text-eyebrow/85"
              />
            </div>
          ) : null}
          {toolbar ? (
            <div className="flex flex-wrap items-center gap-2">{toolbar}</div>
          ) : null}
        </div>
      ) : null}

      <div
        role="region"
        aria-label={caption}
        tabIndex={0}
        className="w-full overflow-x-auto rounded-2xl border border-border bg-card"
      >
        <Table>
          <caption className="sr-only">{caption}</caption>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-paper-2">
                {headerGroup.headers.map((header, index) => {
                  const canSort = header.column.getCanSort();
                  const sortDir = header.column.getIsSorted();
                  const isSticky = stickyFirstColumn && index === 0;

                  return (
                    <TableHead
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sortDir === "asc"
                          ? "ascending"
                          : sortDir === "desc"
                            ? "descending"
                            : canSort
                              ? "none"
                              : undefined
                      }
                      className={cn(
                        isSticky &&
                          "sticky left-0 z-20 max-w-[152px] sm:max-w-none bg-paper-2 shadow-[inset_-1px_0_0_var(--border)]",
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow transition-colors hover:text-ink"
                        >
                          <span>
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                          </span>
                          {sortDir === "asc" ? (
                            <ArrowUp
                              className="h-3.5 w-3.5 text-primary"
                              aria-hidden="true"
                            />
                          ) : sortDir === "desc" ? (
                            <ArrowDown
                              className="h-3.5 w-3.5 text-primary"
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowUpDown
                              className="h-3.5 w-3.5 opacity-60"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>

          <TableBody>
            {rows.length > 0 ? (
              rows.map((row) => (
                <TableRow key={row.id} className="group">
                  {row.getAllCells().map((cell, index) => {
                    const isSticky = stickyFirstColumn && index === 0;
                    return (
                      <TableCell
                        key={cell.id}
                        className={cn(
                          isSticky &&
                            "sticky left-0 z-10 max-w-[152px] sm:max-w-none bg-card font-medium text-ink shadow-[inset_-1px_0_0_var(--border-subtle)] group-hover:bg-paper-2",
                        )}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="py-8 text-center text-[14.5px] text-eyebrow"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
