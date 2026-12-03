import { ChevronDown, ExternalLink } from "lucide-react";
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

/** Human data first, then animal and cell work; newest first within each. */
const STUDY_TYPE_RANK: Readonly<Record<StudyType, number>> = {
  RCT: 0,
  Observational: 1,
  Animal: 2,
  "In vitro": 3,
};

/** Studies shown before the rest fold behind "Show all". */
const VISIBLE_STUDIES = 5;

const SOURCE_LINK_CLASS =
  "inline-flex items-center gap-1 whitespace-nowrap text-primary hover:text-primary-hover hover:underline underline-offset-3";

function StudySource({ pmid, doi }: Pick<StudyRow, "pmid" | "doi">) {
  if (pmid) {
    return (
      <a
        href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`}
        target="_blank"
        rel="noopener noreferrer"
        className={SOURCE_LINK_CLASS}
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
        className={SOURCE_LINK_CLASS}
      >
        DOI
        <ExternalLink className="h-3 w-3" aria-hidden="true" />
      </a>
    );
  }
  return null;
}

/** Bare counts read as "n = 1,961"; descriptive sizes stay as written. */
function formatSampleSize(value: string): string {
  const trimmed = value.trim();
  return /^[\d,.\s]+$/.test(trimmed) ? `n = ${trimmed}` : trimmed;
}

function StudyItem({ study }: { study: StudyRow }) {
  return (
    <li className="py-4 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span
          className={cn(
            "status-badge status-badge-sm",
            STUDY_TYPE_CLASSES[study.type],
          )}
        >
          {study.type}
        </span>
        <p className="font-medium text-[15px] text-ink">{study.studyName}</p>
      </div>
      <p className="mt-1.5 text-[14.5px] leading-[1.55] text-body">
        {study.finding}
      </p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-eyebrow">
        <span className="font-mono tabular-nums">{study.year}</span>
        {study.sampleSize ? <span>{formatSampleSize(study.sampleSize)}</span> : null}
        <span className="font-mono text-[12.5px]">
          <StudySource pmid={study.pmid} doi={study.doi} />
        </span>
      </p>
    </li>
  );
}

export interface StudyTableProps {
  studies: StudyRow[];
  caption?: string;
  className?: string;
}

/**
 * Key studies as a readable list: design, name, finding, then year, sample
 * size and source on one quiet line. Past the first few, the rest fold.
 */
export function StudyTable({
  studies,
  caption = "Key published studies",
  className,
}: StudyTableProps) {
  if (studies.length === 0) return null;

  const sorted = [...studies].sort(
    (a, b) =>
      STUDY_TYPE_RANK[a.type] - STUDY_TYPE_RANK[b.type] || b.year - a.year,
  );
  const shown = sorted.slice(0, VISIBLE_STUDIES);
  const folded = sorted.slice(VISIBLE_STUDIES);

  return (
    <div className={cn("card-surface p-5 sm:p-6", className)}>
      <ul aria-label={caption} className="divide-y divide-border-subtle">
        {shown.map((study) => (
          <StudyItem key={study.id} study={study} />
        ))}
      </ul>

      {folded.length > 0 ? (
        <details className="group/studies">
          <summary className="mt-2 inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-border bg-paper-2 px-3.5 py-1.5 text-[13.5px] font-medium text-ink-2 transition-colors hover:border-primary/40 hover:text-primary [&::-webkit-details-marker]:hidden">
            <span className="group-open/studies:hidden">
              Show all {studies.length} studies
            </span>
            <span className="hidden group-open/studies:inline">Show fewer</span>
            <ChevronDown
              className="h-4 w-4 transition-transform group-open/studies:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <ul className="mt-4 divide-y divide-border-subtle border-t border-border-subtle pt-4">
            {folded.map((study) => (
              <StudyItem key={study.id} study={study} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
