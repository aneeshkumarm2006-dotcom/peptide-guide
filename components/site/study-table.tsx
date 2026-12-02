"use client";

import { ExternalLink } from "lucide-react";
import { DataTable, type DataTableColumnDef } from "@/components/site/data-table";
import { cn } from "@/lib/utils";

export type StudyType = "RCT" | "Observational" | "Animal" | "In vitro";

export interface StudyRow {
  id: string;
  studyName: string;
  year: number;
  type: StudyType;
  sampleSize: string;
  finding: string;
  pmid?: string;
  doi?: string;
}

const STUDY_TYPE_CLASSES: Readonly<Record<StudyType, string>> = {
  RCT: "bg-grade-a-bg border-grade-a-border text-grade-a-fg",
  Observational: "bg-grade-b-bg border-grade-b-border text-grade-b-fg",
  Animal: "bg-grade-c-bg border-grade-c-border text-grade-c-fg",
  "In vitro": "bg-grade-d-bg border-grade-d-border text-grade-d-fg",
};

const studyColumns: DataTableColumnDef<StudyRow>[] = [
  {
    accessorKey: "studyName",
    header: "Study",
    cell: ({ row }) => (
      <span className="font-medium text-ink">{row.original.studyName}</span>
    ),
  },
  {
    accessorKey: "year",
    header: "Year",
    cell: ({ row }) => (
      <span className="font-mono text-[13.5px] tabular-nums text-ink-2">
        {row.original.year}
      </span>
    ),
  },
  {
    accessorKey: "type",
    header: "Design",
    cell: ({ row }) => (
      <span
        className={cn(
          "status-badge status-badge-sm",
          STUDY_TYPE_CLASSES[row.original.type],
        )}
      >
        {row.original.type}
      </span>
    ),
  },
  {
    accessorKey: "sampleSize",
    header: "n",
    enableSorting: false,
    cell: ({ row }) => (
      <span className="font-mono text-[13.5px] tabular-nums text-ink-2 whitespace-nowrap">
        {row.original.sampleSize}
      </span>
    ),
  },
  {
    accessorKey: "finding",
    header: "Primary finding",
    enableSorting: false,
    cell: ({ row }) => (
      <span className="block min-w-[220px] text-[14px] leading-[1.5] text-body">
        {row.original.finding}
      </span>
    ),
  },
  {
    id: "source",
    header: "Source",
    enableSorting: false,
    cell: ({ row }) => {
      const { pmid, doi } = row.original;
      if (pmid) {
        return (
          <a
            href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[12.5px] text-primary hover:text-primary-hover hover:underline underline-offset-3"
          >
            PMID {pmid}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        );
      }
      if (doi) {
        return (
          <a
            href={`https://doi.org/${doi}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[12.5px] text-primary hover:text-primary-hover hover:underline underline-offset-3"
          >
            DOI
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        );
      }
      return <span className="text-eyebrow">—</span>;
    },
  },
];

export interface StudyTableProps {
  studies: StudyRow[];
  caption?: string;
  className?: string;
}

export function StudyTable({
  studies,
  caption = "Key published studies",
  className,
}: StudyTableProps) {
  return (
    <DataTable
      data={studies}
      columns={studyColumns}
      caption={caption}
      stickyFirstColumn
      initialSorting={[{ id: "year", desc: true }]}
      className={className}
    />
  );
}
