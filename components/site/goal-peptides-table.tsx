"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { DataTable, type DataTableColumnDef } from "@/components/site/data-table";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import type { EvidenceGrade, LegalStatus } from "@/lib/schemas/index";

export interface GoalPeptideTableRow {
  slug: string;
  name: string;
  category: string;
  isPeptide: boolean;
  evidenceGrade: EvidenceGrade;
  legalStatus: LegalStatus;
  routeSummary: string;
  costSummary: string;
  rxRequired: boolean;
}

export interface GoalPeptidesTableProps {
  rows: GoalPeptideTableRow[];
  goalName: string;
  className?: string;
}

/**
 * Compared table of compounds for a goal hub (`/categories/{slug}`).
 * Rows arrive ordered approved-medicines-first from the data layer; sorting is
 * disabled by default so that clinical evidence hierarchy is preserved.
 */
export function GoalPeptidesTable({
  rows,
  goalName,
  className,
}: GoalPeptidesTableProps) {
  const columns = useMemo<DataTableColumnDef<GoalPeptideTableRow>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Compound",
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div
              data-goal-peptide-row={item.slug}
              data-legal-status={item.legalStatus}
              className="space-y-1 min-w-[120px]"
            >
              <Link
                href={`/peptides/${item.slug}`}
                className="inline-flex items-center gap-1 font-medium text-ink transition-colors hover:text-primary hover:underline underline-offset-3"
              >
                <span>{item.name}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
              </Link>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] text-eyebrow">
                  {item.category}
                </span>
                {!item.isPeptide ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-ink-2 px-2 py-0.5 font-mono text-[10.5px] font-medium text-white">
                    <Info className="h-2.5 w-2.5" aria-hidden="true" />
                    Not a peptide
                  </span>
                ) : null}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "evidenceGrade",
        header: "Evidence",
        enableSorting: false,
        cell: ({ row }) => (
          <EvidenceGradeBadge
            grade={row.original.evidenceGrade}
            showLabel
            size="sm"
          />
        ),
      },
      {
        accessorKey: "legalStatus",
        header: "Legal status",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="space-y-1">
            <LegalStatusBadge status={row.original.legalStatus} size="sm" />
            <p className="font-mono text-[11px] text-eyebrow">
              {row.original.rxRequired ? "Prescription required" : "No approved Rx"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "routeSummary",
        header: "Route",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block min-w-[115px] text-[14px] text-ink-2">
            {row.original.routeSummary}
          </span>
        ),
      },
      {
        accessorKey: "costSummary",
        header: "Cost range",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block min-w-[96px] whitespace-nowrap font-mono text-[13px] text-ink-2 tabular-nums">
            {row.original.costSummary}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <DataTable
      data={rows}
      columns={columns}
      caption={`Compounds studied for ${goalName}, ordered with approved medicines first`}
      stickyFirstColumn
      className={className}
    />
  );
}
