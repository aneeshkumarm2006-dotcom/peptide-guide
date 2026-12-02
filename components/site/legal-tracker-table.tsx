"use client";

import { useState } from "react";
import Link from "next/link";
import type { ColumnFiltersState } from "@tanstack/react-table";
import { ExternalLink } from "lucide-react";
import { DataTable, type DataTableColumnDef } from "@/components/site/data-table";
import {
  EvidenceGradeBadge,
  type EvidenceGrade,
} from "@/components/site/evidence-grade-badge";
import {
  LEGAL_STATUS_CONFIG,
  LegalStatusBadge,
  type LegalStatus,
} from "@/components/site/legal-status-badge";

export interface LegalTrackerRow {
  slug: string;
  name: string;
  legalStatus: LegalStatus;
  evidenceGrade: EvidenceGrade;
  approvedBrands: string;
  compoundingSummary: string;
  prescriptionRequired: string;
  wadaStatus: string;
  lastChecked: string;
  sourceUrl?: string;
  sourceTitle?: string;
}

const STATUS_FILTERS: ReadonlyArray<{ label: string; value: LegalStatus | "all" }> =
  [
    { label: "All", value: "all" },
    { label: LEGAL_STATUS_CONFIG.approved.label, value: "approved" },
    { label: LEGAL_STATUS_CONFIG.compoundable.label, value: "compoundable" },
    { label: LEGAL_STATUS_CONFIG["research-only"].label, value: "research-only" },
    { label: LEGAL_STATUS_CONFIG.restricted.label, value: "restricted" },
  ];

const trackerColumns: DataTableColumnDef<LegalTrackerRow>[] = [
  {
    accessorKey: "name",
    header: "Compound",
    cell: ({ row }) => (
      <Link
        href={`/peptides/${row.original.slug}`}
        prefetch={false}
        className="font-semibold text-primary hover:text-primary-hover hover:underline underline-offset-3"
      >
        {row.original.name}
      </Link>
    ),
  },
  {
    accessorKey: "legalStatus",
    header: "Legal status",
    filterFn: "equalsString",
    cell: ({ row }) => (
      <LegalStatusBadge status={row.original.legalStatus} size="sm" />
    ),
  },
  {
    accessorKey: "evidenceGrade",
    header: "Evidence",
    cell: ({ row }) => (
      <EvidenceGradeBadge grade={row.original.evidenceGrade} size="sm" />
    ),
  },
  {
    accessorKey: "approvedBrands",
    header: "Approved brands",
    enableSorting: false,
    cell: ({ row }) => (
      <span className="block min-w-[140px] text-[14px] text-ink-2">
        {row.original.approvedBrands}
      </span>
    ),
  },
  {
    accessorKey: "compoundingSummary",
    header: "Compounding",
    enableSorting: false,
    cell: ({ row }) => (
      <span className="block min-w-[160px] text-[14px] text-body">
        {row.original.compoundingSummary}
      </span>
    ),
  },
  {
    accessorKey: "prescriptionRequired",
    header: "Rx required",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-[14px] text-ink-2">
        {row.original.prescriptionRequired}
      </span>
    ),
  },
  {
    accessorKey: "wadaStatus",
    header: "WADA",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-[14px] text-ink-2">
        {row.original.wadaStatus}
      </span>
    ),
  },
  {
    accessorKey: "lastChecked",
    header: "Checked",
    cell: ({ row }) => (
      <div className="space-y-0.5 whitespace-nowrap">
        <span className="block font-mono text-[13px] tabular-nums text-eyebrow">
          {row.original.lastChecked}
        </span>
        {row.original.sourceUrl ? (
          <a
            href={row.original.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Primary regulatory source for ${row.original.name}`}
            title={row.original.sourceTitle ?? "Primary regulatory source"}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover hover:decoration-primary"
          >
            <span>Source</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        ) : null}
      </div>
    ),
  },
];

export interface LegalTrackerTableProps {
  entries: LegalTrackerRow[];
  caption?: string;
  className?: string;
}

/**
 * Filterable TanStack Table for the legal-status tracker (D7 status badges,
 * sticky first column, horizontal scroll on mobile).
 */
export function LegalTrackerTable({
  entries,
  caption = "Peptide legal-status tracker",
  className,
}: LegalTrackerTableProps) {
  const [selectedStatus, setSelectedStatus] = useState<LegalStatus | "all">(
    "all",
  );
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  function handleStatusClick(value: LegalStatus | "all") {
    setSelectedStatus(value);
    setColumnFilters(
      value === "all" ? [] : [{ id: "legalStatus", value }],
    );
  }

  return (
    <DataTable
      data={entries}
      columns={trackerColumns}
      caption={caption}
      stickyFirstColumn
      searchable
      searchPlaceholder="Search compounds or brands…"
      columnFilters={columnFilters}
      onColumnFiltersChange={setColumnFilters}
      toolbar={
        <div
          role="group"
          aria-label="Filter by legal status"
          className="flex flex-wrap gap-1.5"
        >
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={selectedStatus === filter.value}
              onClick={() => handleStatusClick(filter.value)}
              className="pill py-1.5 px-3 text-[13px]"
            >
              {filter.label}
            </button>
          ))}
        </div>
      }
      className={className}
    />
  );
}
