import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowRight, Calculator, ShieldCheck } from "lucide-react";
import {
  ComparisonTable,
  type ComparisonRow,
  type ComparisonSubject,
} from "@/components/site/comparison-table";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { FaqAccordion } from "@/components/site/faq-accordion";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { PeptideCard } from "@/components/site/peptide-card";
import { ReferencesList } from "@/components/site/references-list";
import { serializeReconstitutionState, toQueryString } from "@/lib/calc";
import {
  buildComparisonCitationTargets,
  buildComparisonReferences,
  buildComparisonRowDescriptors,
  buildComparisonToc,
} from "@/lib/compare/comparison-helpers";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  getComparisonBySlug,
  getComparisonsForPeptides,
  getGoalsForPeptides,
  getPostsForPeptides,
  getPublishedComparisonSlugs,
  resolveComparisonCanonicalRedirect,
} from "@/lib/data/index";
import { MarkdownContent } from "@/lib/markdown/index";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface ComparisonDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedComparisonSlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  return [{ slug: "semaglutide-vs-tirzepatide" }];
}

export async function generateMetadata({
  params,
}: ComparisonDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const comparison = await getComparisonBySlug(slug);
  if (!comparison) {
    return { title: "Comparison not found" };
  }

  return {
    title: `${comparison.title}: Key Differences`,
    description:
      comparison.metaDescription?.trim() || comparison.verdictSummary,
    alternates: {
      canonical: absoluteUrl(`/compare/${comparison.slug}`),
    },
  };
}

export default async function ComparisonDetailPage({
  params,
}: ComparisonDetailPageProps) {
  const { slug } = await params;
  const [comparison, autoLinks] = await Promise.all([
    getComparisonBySlug(slug),
    getAutoLinkCatalog(),
  ]);

  if (!comparison) {
    const canonicalSlug = await resolveComparisonCanonicalRedirect(slug);
    if (canonicalSlug && canonicalSlug !== slug) {
      permanentRedirect(`/compare/${canonicalSlug}`);
    }
    notFound();
  }

  const { peptideA, peptideB } = comparison;
  const pairIds = [peptideA.id, peptideB.id];

  const [peerComparisons, sharedGoals, relatedPosts] = await Promise.all([
    getComparisonsForPeptides(pairIds, comparison.slug),
    getGoalsForPeptides(pairIds),
    getPostsForPeptides(pairIds, 4),
  ]);

  // Combine explicit relatedComparisons with other comparisons involving A or B (deduplicated).
  const relatedComparisonMap = new Map<
    string,
    { id: string; title: string; slug: string }
  >();
  for (const item of comparison.relatedComparisons) {
    relatedComparisonMap.set(item.slug, item);
  }
  for (const item of peerComparisons) {
    if (!relatedComparisonMap.has(item.slug)) {
      relatedComparisonMap.set(item.slug, {
        id: item.id,
        title: item.title,
        slug: item.slug,
      });
    }
  }
  const relatedComparisons = Array.from(relatedComparisonMap.values());

  const subjects: ComparisonSubject[] = [
    {
      key: "a",
      label: peptideA.name,
      sublabel: peptideA.isPeptide ? peptideA.category : "Not a peptide",
    },
    {
      key: "b",
      label: peptideB.name,
      sublabel: peptideB.isPeptide ? peptideB.category : "Not a peptide",
    },
  ];

  const rowDescriptors = buildComparisonRowDescriptors(peptideA, peptideB);
  const comparisonRows: ComparisonRow[] = rowDescriptors.map((row) => {
    if (row.kind === "evidence") {
      return {
        metric: row.metric,
        values: {
          a: (
            <div className="space-y-1.5">
              <EvidenceGradeBadge grade={row.gradeA} showLabel size="sm" />
              {row.noteA ? (
                <p className="text-[13px] leading-[1.48] text-body">
                  {row.noteA}
                </p>
              ) : null}
            </div>
          ),
          b: (
            <div className="space-y-1.5">
              <EvidenceGradeBadge grade={row.gradeB} showLabel size="sm" />
              {row.noteB ? (
                <p className="text-[13px] leading-[1.48] text-body">
                  {row.noteB}
                </p>
              ) : null}
            </div>
          ),
        },
      };
    }

    if (row.kind === "legal") {
      return {
        metric: row.metric,
        values: {
          a: (
            <div className="space-y-1.5">
              <LegalStatusBadge status={row.statusA} size="sm" />
              <p className="font-mono text-[11.5px] text-eyebrow">
                {row.rxA ? "Prescription required" : "No approved Rx"} ·{" "}
                {row.wadaA}
              </p>
            </div>
          ),
          b: (
            <div className="space-y-1.5">
              <LegalStatusBadge status={row.statusB} size="sm" />
              <p className="font-mono text-[11.5px] text-eyebrow">
                {row.rxB ? "Prescription required" : "No approved Rx"} ·{" "}
                {row.wadaB}
              </p>
            </div>
          ),
        },
      };
    }

    return {
      metric: row.metric,
      values: {
        a: row.mono ? (
          <span className="font-mono text-[13px] tabular-nums">
            {row.valueA}
          </span>
        ) : (
          row.valueA
        ),
        b: row.mono ? (
          <span className="font-mono text-[13px] tabular-nums">
            {row.valueB}
          </span>
        ) : (
          row.valueB
        ),
      },
    };
  });

  const references = buildComparisonReferences(peptideA, peptideB);
  const citationTargets = buildComparisonCitationTargets(
    peptideA,
    peptideB,
    references,
  );

  const presetPeptides = [peptideA, peptideB].filter(
    (p) => p.reconstitutionPreset !== null,
  );

  const toc = buildComparisonToc(comparison, {
    hasRelated: true,
    referencesCount: references.length,
  });

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Compare", href: "/compare" },
        { label: comparison.title },
      ]}
      eyebrow="Side-by-side comparison"
      title={`${comparison.title}: Key Differences`}
      headerMeta={
        <>
          <Link
            href={`/peptides/${peptideA.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[13px] font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
          >
            <span>{peptideA.name}</span>
            <LegalStatusBadge status={peptideA.legalStatus} size="sm" />
          </Link>
          <span className="font-mono text-[12px] text-eyebrow">vs</span>
          <Link
            href={`/peptides/${peptideB.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[13px] font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
          >
            <span>{peptideB.name}</span>
            <LegalStatusBadge status={peptideB.legalStatus} size="sm" />
          </Link>
        </>
      }
      variant="health"
      author={comparison.author}
      reviewer={comparison.reviewer}
      lastReviewed={formatDisplayDate(comparison.lastReviewed) ?? undefined}
      lastUpdated={formatDisplayDate(comparison.updatedAt) ?? undefined}
      toc={toc}
      currentPath={`/compare/${comparison.slug}`}
    >
      {/* 1. Direct answer in the first two sentences */}
      <section
        id="direct-answer"
        data-testid="compare-direct-answer"
        aria-labelledby="direct-answer-heading"
        className="scroll-mt-24 rounded-2xl border border-primary/25 bg-secondary p-5 sm:p-6 space-y-2.5"
      >
        <p className="eyebrow text-primary">Direct answer</p>
        <h2 id="direct-answer-heading" className="sr-only">
          Direct answer
        </h2>
        <p className="prose-measure text-[16.5px] font-medium leading-[1.62] text-ink">
          {comparison.verdictSummary}
        </p>
      </section>

      {/* 2. Side-by-side comparison table */}
      <section
        id="side-by-side"
        aria-labelledby="side-by-side-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">At a glance</p>
            <h2 id="side-by-side-heading" className="heading-section mt-2">
              {peptideA.name} vs {peptideB.name} side by side
            </h2>
          </div>
          <Link
            href="/methodology"
            prefetch={false}
            className="text-[14px] font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
          >
            How we grade evidence (A–D)
          </Link>
        </div>

        <ComparisonTable
          subjects={subjects}
          rows={comparisonRows}
          metricHeading="Metric"
          caption={`Side-by-side comparison of ${peptideA.name} and ${peptideB.name}`}
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
          <Link
            href={`/peptides/${peptideA.slug}`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
          >
            Full {peptideA.name} profile
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href={`/peptides/${peptideB.slug}`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
          >
            Full {peptideB.name} profile
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/tools/legal-status"
            className="inline-flex items-center gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
          >
            Check live legal-status tracker
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 3. Written analysis sections (>= 600 words enforced by pre-publish checklist) */}
      <div className="card-surface p-5 sm:p-7">
        <MarkdownContent
          source={comparison.body}
          autoLinks={autoLinks}
          citations={citationTargets}
        />
      </div>

      {/* 4. Data-driven related reading, profiles, goals, guides, and calculators */}
      <section
        id="related-links"
        aria-labelledby="compare-related-heading"
        className="scroll-mt-24 space-y-6"
      >
        <div>
          <p className="eyebrow">Continue reading</p>
          <h2 id="compare-related-heading" className="heading-section mt-2">
            Full profiles, categories &amp; tools
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[peptideA, peptideB].map((peptide) => (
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

        {relatedComparisons.length > 0 ? (
          <div className="space-y-3">
            <h3 className="heading-sub">Related comparisons</h3>
            <div className="flex flex-wrap gap-2.5">
              {relatedComparisons.map((item) => (
                <Link
                  key={item.id}
                  href={`/compare/${item.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-[14px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary"
                >
                  <span>{item.title}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        {relatedPosts.length > 0 ? (
          <div className="space-y-3">
            <h3 className="heading-sub">Related guides &amp; updates</h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {relatedPosts.map((post) => {
                const href =
                  post.type === "news"
                    ? `/news/${post.slug}`
                    : `/guides/${post.slug}`;
                return (
                  <Link
                    key={post.id}
                    href={href}
                    className="group card-interactive flex flex-col justify-between p-4 sm:p-5"
                  >
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-primary">
                        {post.type === "news" ? "News update" : "Guide"} ·{" "}
                        {post.readingTimeMinutes} min read
                      </p>
                      <p className="mt-1.5 font-serif text-[20px] leading-[1.22] text-ink transition-colors group-hover:text-primary">
                        {post.title}
                      </p>
                      <p className="mt-1.5 text-[14px] leading-[1.5] text-body">
                        {post.dek}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                      {post.type === "news" ? "Read update" : "Read guide"}
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          <h3 className="heading-sub">Categories &amp; tools</h3>
          <div className="flex flex-wrap gap-2.5">
            {sharedGoals.map((goal) => (
              <Link
                key={goal.id}
                href={`/categories/${goal.slug}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-[14px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary"
              >
                <span>Peptides for {goal.name}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ))}

            {presetPeptides.map((peptide) => {
              const preset = peptide.reconstitutionPreset!;
              const href = `/tools/reconstitution-calculator?${toQueryString({
                peptide: peptide.slug,
                ...serializeReconstitutionState({
                  vial: preset.vialMg,
                  vialUnit: "mg",
                  water: preset.waterMl,
                  dose: preset.targetDoseMcg,
                  doseUnit: "mcg",
                  syringe: preset.syringeType,
                }),
              })}`;
              return (
                <Link
                  key={peptide.id}
                  href={href}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper-2 px-4 py-2 text-[14px] font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Calculator
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>{peptide.name} calculator</span>
                </Link>
              );
            })}

            <Link
              href="/tools/legal-status"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper-2 px-4 py-2 text-[14px] font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
            >
              <ShieldCheck
                className="h-3.5 w-3.5 text-primary"
                aria-hidden="true"
              />
              <span>Legal-status tracker</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 5. FAQ */}
      {comparison.faqs.length > 0 ? (
        <section
          id="faq"
          aria-labelledby="compare-faq-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Common questions</p>
            <h2 id="compare-faq-heading" className="heading-section mt-2">
              {comparison.title} FAQ
            </h2>
          </div>
          <div className="card-surface px-5 py-2 sm:px-6">
            <FaqAccordion items={comparison.faqs} />
          </div>
        </section>
      ) : null}

      {/* 6. References */}
      {references.length > 0 ? (
        <div id="references" className="scroll-mt-24">
          <ReferencesList references={references} />
        </div>
      ) : null}
    </PageShell>
  );
}
