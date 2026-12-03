import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageShell } from "@/components/site/page-shell";
import {
  formatUpdatedLabel,
  getPublishedGlossaryTerms,
  getSiteStats,
} from "@/lib/data/index";
import { groupGlossaryTermsByLetter } from "@/lib/glossary/glossary-helpers";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Peptide Glossary (A–Z)",
  description:
    "Plain-English A–Z definitions for peptide pharmacology, reconstitution arithmetic, compounding pathways, and clinical evidence terms.",
  alternates: {
    canonical: absoluteUrl("/glossary"),
  },
};

export default async function GlossaryIndexPage() {
  const [terms, stats] = await Promise.all([
    getPublishedGlossaryTerms(),
    getSiteStats(),
  ]);

  const layout = groupGlossaryTermsByLetter(terms);
  const updatedLabel = formatUpdatedLabel(stats.latestUpdatedAt);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Glossary" },
      ]}
      eyebrow="A–Z reference"
      title="Peptide glossary"
      subtitle="Plain-English definitions for peptide chemistry, reconstitution arithmetic, compounding rules, and clinical trial language."
      headerMeta={
        <>
          <span
            data-testid="glossary-total-count"
            className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums"
          >
            {terms.length} {terms.length === 1 ? "term" : "terms"}
          </span>
          {updatedLabel ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
              {updatedLabel}
            </span>
          ) : null}
        </>
      }
      currentPath="/glossary"
    >
      {/* A–Z Jump links */}
      <nav
        aria-label="Jump to letter"
        data-testid="glossary-az-nav"
        className="card-surface p-3.5 sm:p-4"
      >
        <ul className="flex flex-wrap gap-1.5">
          {layout.letters.map((letter) => {
            const isActive = layout.activeLetters.has(letter);
            const anchorId =
              letter === "#" ? "letter-num" : `letter-${letter.toLowerCase()}`;

            if (!isActive) {
              return (
                <li key={letter}>
                  <span
                    aria-disabled="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg font-mono text-[12.5px] text-eyebrow/45 select-none"
                  >
                    {letter}
                  </span>
                </li>
              );
            }

            return (
              <li key={letter}>
                <a
                  href={`#${anchorId}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-paper-2 font-mono text-[12.5px] font-medium text-ink transition-colors hover:border-primary hover:bg-secondary hover:text-primary"
                >
                  {letter}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Letter groups */}
      {layout.groups.length > 0 ? (
        <div className="space-y-10" data-testid="glossary-groups">
          {layout.groups.map((group) => (
            <section
              key={group.letter}
              id={group.anchorId}
              aria-labelledby={`${group.anchorId}-heading`}
              className="scroll-mt-24 space-y-4"
            >
              <div className="flex items-baseline justify-between border-b border-border pb-2">
                <h2
                  id={`${group.anchorId}-heading`}
                  className="font-serif text-[28px] font-normal leading-none text-ink"
                >
                  {group.letter}
                </h2>
                <span className="font-mono text-[12px] text-eyebrow tabular-nums">
                  {group.terms.length}{" "}
                  {group.terms.length === 1 ? "term" : "terms"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {group.terms.map((item) => (
                  <Link
                    key={item.id}
                    href={`/glossary/${item.slug}`}
                    className="group card-interactive flex flex-col justify-between p-5"
                  >
                    <div>
                      <h3 className="font-serif text-[21px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                        {item.term}
                      </h3>
                      {item.aka.length > 0 ? (
                        <p className="mt-1 font-mono text-[11.5px] text-eyebrow">
                          Also known as: {item.aka.join(" · ")}
                        </p>
                      ) : null}
                      <p className="mt-2.5 text-[14.5px] leading-[1.58] text-body">
                        {item.definition}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                      Read definition
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="card-surface p-6 text-[15px] text-body">
          No glossary terms are published yet.
        </div>
      )}
    </PageShell>
  );
}
