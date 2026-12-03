import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Calculator } from "lucide-react";
import { FaqAccordion } from "@/components/site/faq-accordion";
import { PageShell } from "@/components/site/page-shell";
import { PeptideCard } from "@/components/site/peptide-card";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  getGlossaryTermBySlug,
  getPeptidesMentioningGlossaryTerm,
  getPublishedGlossarySlugs,
} from "@/lib/data/index";
import { buildGlossaryToc } from "@/lib/glossary/glossary-helpers";
import { MarkdownContent } from "@/lib/markdown/index";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface GlossaryTermPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedGlossarySlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  return [{ slug: "reconstitution" }];
}

export async function generateMetadata({
  params,
}: GlossaryTermPageProps): Promise<Metadata> {
  const { slug } = await params;
  const term = await getGlossaryTermBySlug(slug);
  if (!term) {
    return {
      title: "Glossary term not found",
    };
  }
  return {
    title: `${term.term} — Glossary`,
    description: term.metaDescription?.trim() || term.definition,
    alternates: {
      canonical: absoluteUrl(`/glossary/${term.slug}`),
    },
  };
}

export default async function GlossaryTermPage({
  params,
}: GlossaryTermPageProps) {
  const { slug } = await params;
  const [term, autoLinks] = await Promise.all([
    getGlossaryTermBySlug(slug),
    getAutoLinkCatalog(),
  ]);

  if (!term) {
    notFound();
  }

  const mentioningPeptides = await getPeptidesMentioningGlossaryTerm({
    slug: term.slug,
    term: term.term,
    aka: term.aka,
  });

  const toc = buildGlossaryToc(term, {
    mentioningPeptidesCount: mentioningPeptides.length,
  });

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Glossary", href: "/glossary" },
        { label: term.term },
      ]}
      eyebrow="Glossary"
      title={term.term}
      variant="health"
      author={term.author}
      reviewer={term.reviewer}
      lastReviewed={formatDisplayDate(term.lastReviewed) ?? undefined}
      lastUpdated={formatDisplayDate(term.updatedAt) ?? undefined}
      toc={toc}
      currentPath={`/glossary/${term.slug}`}
    >
      {/* 1. Definition first, immediately followed by "Also known as" */}
      <section
        id="definition"
        data-testid="glossary-definition"
        aria-labelledby="glossary-definition-heading"
        className="scroll-mt-24 rounded-2xl border border-primary/25 bg-secondary p-5 sm:p-6 space-y-4"
      >
        <div>
          <p className="eyebrow text-primary">Definition</p>
          <h2 id="glossary-definition-heading" className="sr-only">
            Definition
          </h2>
          <p className="mt-2 prose-measure text-[17px] font-medium leading-[1.6] text-ink">
            {term.definition}
          </p>
        </div>

        {term.aka.length > 0 ? (
          <div
            data-testid="glossary-aka"
            className="border-t border-primary/15 pt-3.5"
          >
            <p className="font-mono text-[11.5px] uppercase tracking-[0.1em] text-eyebrow">
              Also known as
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {term.aka.map((alias) => (
                <li
                  key={alias}
                  className="rounded-full border border-border bg-card px-3 py-1 font-mono text-[12.5px] text-ink-2"
                >
                  {alias}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* 2. Worked example (when present) */}
      {term.workedExample ? (
        <section
          id="worked-example"
          aria-labelledby="glossary-example-heading"
          className="scroll-mt-24 card-surface p-5 sm:p-6 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow text-primary">Worked example</p>
              <h2
                id="glossary-example-heading"
                className="mt-1 font-serif text-[22px] font-normal leading-[1.2] text-ink"
              >
                {term.term} in numbers
              </h2>
            </div>
            <Link
              href="/tools/reconstitution-calculator"
              className="btn btn-light btn-sm"
            >
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              Open calculator
            </Link>
          </div>
          <p className="prose-measure text-[15.5px] leading-[1.65] text-ink-2">
            {term.workedExample}
          </p>
        </section>
      ) : null}

      {/* 3. Expanded explanation */}
      <div className="card-surface p-5 sm:p-7">
        <MarkdownContent
          source={term.body}
          autoLinks={autoLinks}
          currentEntity={{ type: "glossary", slug: term.slug }}
        />
      </div>

      {/* 4. Related glossary terms */}
      {term.related.length > 0 ? (
        <section
          id="related-terms"
          data-testid="glossary-related-terms"
          aria-labelledby="glossary-related-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Connected concepts</p>
            <h2 id="glossary-related-heading" className="heading-section mt-2">
              Related terms
            </h2>
          </div>

          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {term.related.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/glossary/${item.slug}`}
                  className="group card-interactive flex h-full flex-col justify-between p-5"
                >
                  <div>
                    <p className="font-serif text-[21px] text-ink transition-colors group-hover:text-primary">
                      {item.term}
                    </p>
                    <p className="mt-1.5 text-[14px] leading-[1.55] text-body">
                      {item.definition}
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                    Read definition
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 5. Peptides that mention this term (computed from published profiles) */}
      {mentioningPeptides.length > 0 ? (
        <section
          id="mentioned-in-peptides"
          data-testid="glossary-mentioning-peptides"
          aria-labelledby="glossary-peptides-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Where it appears</p>
              <h2
                id="glossary-peptides-heading"
                className="heading-section mt-2"
              >
                Peptides that mention {term.term.toLowerCase()}
              </h2>
            </div>
            <span className="font-mono text-[12px] text-eyebrow tabular-nums">
              {mentioningPeptides.length}{" "}
              {mentioningPeptides.length === 1 ? "profile" : "profiles"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {mentioningPeptides.map((peptide) => (
              <PeptideCard
                key={peptide.id}
                name={peptide.name}
                slug={peptide.slug}
                category={peptide.category}
                summary={peptide.summary}
                legalStatus={peptide.legalStatus}
                evidenceGrade={peptide.evidenceGrade}
                isPeptide={peptide.isPeptide}
                route={peptide.routes[0]}
                halfLife={peptide.halfLife}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* 6. FAQ */}
      {term.faqs.length > 0 ? (
        <section
          id="faq"
          aria-labelledby="glossary-faq-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Common questions</p>
            <h2 id="glossary-faq-heading" className="heading-section mt-2">
              {term.term} FAQ
            </h2>
          </div>
          <div className="card-surface px-5 py-2 sm:px-6">
            <FaqAccordion items={term.faqs} />
          </div>
        </section>
      ) : null}
    </PageShell>
  );
}
