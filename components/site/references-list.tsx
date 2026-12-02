import { ExternalLink } from "lucide-react";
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

function getReferenceUrl(ref: ReferenceItem): string | undefined {
  if (ref.url) return ref.url;
  if (ref.pmid) return `https://pubmed.ncbi.nlm.nih.gov/${ref.pmid}/`;
  if (ref.doi) return `https://doi.org/${ref.doi}`;
  return undefined;
}

export function ReferencesList({
  references,
  title = "Primary sources and references",
  className,
}: ReferencesListProps) {
  if (references.length === 0) return null;

  return (
    <section
      aria-label={title}
      className={cn("card-surface p-5 sm:p-6", className)}
    >
      <p className="eyebrow">Citations</p>
      <h2 className="mt-2 font-serif text-[24px] font-normal leading-[1.2] tracking-[-0.02em] text-ink">
        {title}
      </h2>

      <ol className="mt-5 divide-y divide-border-subtle">
        {references.map((ref, index) => {
          const href = getReferenceUrl(ref);
          return (
            <li
              key={ref.id}
              id={`ref-${ref.id}`}
              className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 py-3.5 first:pt-0 last:pb-0 text-[14px] leading-[1.55]"
            >
              <span className="font-mono text-[12.5px] font-medium text-eyebrow tabular-nums">
                [{index + 1}]
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-ink">
                  <span className="text-body">{ref.authors}.</span>{" "}
                  <span className="font-medium text-ink">{ref.title}.</span>{" "}
                  <span className="italic text-body">{ref.source}</span>{" "}
                  <span className="font-mono text-[13px] text-eyebrow">
                    ({ref.year})
                  </span>
                  .
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]">
                  {ref.pmid ? (
                    <a
                      href={`https://pubmed.ncbi.nlm.nih.gov/${ref.pmid}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-primary hover:text-primary-hover hover:underline underline-offset-3"
                    >
                      PMID {ref.pmid}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : null}
                  {ref.doi ? (
                    <a
                      href={`https://doi.org/${ref.doi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-primary hover:text-primary-hover hover:underline underline-offset-3"
                    >
                      DOI {ref.doi}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : null}
                  {!ref.pmid && !ref.doi && href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                    >
                      View primary source
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
