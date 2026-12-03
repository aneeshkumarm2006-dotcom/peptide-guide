import { ChevronDown, ExternalLink } from "lucide-react";
import { ReferenceAutoOpen } from "@/components/site/reference-auto-open";
import { cn } from "@/lib/utils";

export interface ReferenceItem {
  id: string;
  authors: string;
  title: string;
  source: string;
  year: number;
  pmid?: string;
  doi?: string;
  url?: string;
}

export interface ReferencesListProps {
  references: readonly ReferenceItem[];
  title?: string;
  className?: string;
}

/** References shown before the rest fold behind "Show all". */
const VISIBLE_REFERENCES = 5;

function getReferenceUrl(ref: ReferenceItem): string | undefined {
  if (ref.url) return ref.url;
  if (ref.pmid) return `https://pubmed.ncbi.nlm.nih.gov/${ref.pmid}/`;
  if (ref.doi) return `https://doi.org/${ref.doi}`;
  return undefined;
}

const LINK_CLASS =
  "inline-flex items-center gap-1 whitespace-nowrap font-mono text-[12px] text-primary hover:text-primary-hover hover:underline underline-offset-3";

function ReferenceRow({ item, number }: { item: ReferenceItem; number: number }) {
  const href = getReferenceUrl(item);
  return (
    <li
      id={`ref-${item.id}`}
      className="grid scroll-mt-28 grid-cols-[30px_minmax(0,1fr)] gap-2 py-2.5 text-[13.5px] leading-[1.5]"
    >
      <span className="font-mono text-[12px] font-medium text-eyebrow tabular-nums">
        [{number}]
      </span>
      <p className="min-w-0 text-body">
        {item.authors.replace(/\.+$/, "")}. <span className="font-medium text-ink">{item.title}.</span>{" "}
        <span className="italic">{item.source}</span> ({item.year}).{" "}
        <span className="inline-flex flex-wrap gap-x-3">
          {item.pmid ? (
            <a
              href={`https://pubmed.ncbi.nlm.nih.gov/${item.pmid}/`}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK_CLASS}
            >
              PMID {item.pmid}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
          {item.doi ? (
            <a
              href={`https://doi.org/${item.doi}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(LINK_CLASS, "whitespace-normal break-all")}
            >
              DOI {item.doi}
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          ) : null}
          {!item.pmid && !item.doi && href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
              Source
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
        </span>
      </p>
    </li>
  );
}

export function ReferencesList({
  references,
  title = "Primary sources and references",
  className,
}: ReferencesListProps) {
  if (references.length === 0) return null;

  const shown = references.slice(0, VISIBLE_REFERENCES);
  const folded = references.slice(VISIBLE_REFERENCES);

  return (
    <section
      aria-label={title}
      className={cn("card-surface p-5 sm:p-6", className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-ink">
          {title}
        </h2>
        <p className="font-mono text-[12px] tabular-nums text-eyebrow">
          {references.length} {references.length === 1 ? "source" : "sources"}
        </p>
      </div>

      <ol className="mt-3 divide-y divide-border-subtle">
        {shown.map((item, index) => (
          <ReferenceRow key={item.id} item={item} number={index + 1} />
        ))}
      </ol>

      {folded.length > 0 ? (
        <details className="group/refs">
          <summary className="mt-2 inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-border bg-paper-2 px-3.5 py-1.5 text-[13.5px] font-medium text-ink-2 transition-colors hover:border-primary/40 hover:text-primary [&::-webkit-details-marker]:hidden">
            <span className="group-open/refs:hidden">
              Show all {references.length} sources
            </span>
            <span className="hidden group-open/refs:inline">Show fewer</span>
            <ChevronDown
              className="h-4 w-4 transition-transform group-open/refs:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <ol className="mt-3 divide-y divide-border-subtle border-t border-border-subtle">
            {folded.map((item, index) => (
              <ReferenceRow
                key={item.id}
                item={item}
                number={VISIBLE_REFERENCES + index + 1}
              />
            ))}
          </ol>
        </details>
      ) : null}

      <ReferenceAutoOpen />
    </section>
  );
}
