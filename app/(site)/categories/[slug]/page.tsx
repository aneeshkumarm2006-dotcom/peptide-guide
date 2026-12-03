import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Calculator, ShieldCheck } from "lucide-react";
import { CatalogBrowser } from "@/components/site/catalog-browser";
import { FaqAccordion } from "@/components/site/faq-accordion";
import {
  GoalPeptidesTable,
  type GoalPeptideTableRow,
} from "@/components/site/goal-peptides-table";
import { PageShell } from "@/components/site/page-shell";
import { ReferencesList } from "@/components/site/references-list";
import { serializeReconstitutionState, toQueryString } from "@/lib/calc";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  getCatalogData,
  getComparisonsForPeptides,
  getGoalBySlug,
  getPostsForPeptides,
  getPublishedGoalSlugs,
} from "@/lib/data/index";
import {
  buildGoalCitationTargets,
  buildGoalReferences,
  buildGoalToc,
  computeGoalStatusBreakdown,
  formatPeptideCostSummary,
  orderGoalPeptides,
} from "@/lib/goals/goal-helpers";
import { MarkdownContent } from "@/lib/markdown/index";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface GoalDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedGoalSlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  return [{ slug: "weight-loss" }];
}

export async function generateMetadata({
  params,
}: GoalDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const goal = await getGoalBySlug(slug);
  if (!goal) {
    return { title: "Category not found" };
  }

  return {
    title: `Peptides for ${goal.name}`,
    description: goal.metaDescription?.trim() || goal.intro,
    alternates: {
      canonical: absoluteUrl(`/categories/${goal.slug}`),
    },
  };
}

export default async function GoalDetailPage({ params }: GoalDetailPageProps) {
  const { slug } = await params;
  const [goal, autoLinks, catalog] = await Promise.all([
    getGoalBySlug(slug),
    getAutoLinkCatalog(),
    getCatalogData(),
  ]);

  if (!goal) {
    notFound();
  }

  // Enforce approved-medicines-first ordering explicitly in addition to serializer ordering.
  const orderedPeptides = orderGoalPeptides(goal.peptides);
  const peptideIds = orderedPeptides.map((p) => p.id);
  const goalIdSet = new Set(peptideIds);
  const catalogItems = catalog.items.filter((item) => goalIdSet.has(item.id));

  const [relatedComparisons, relatedPosts] = await Promise.all([
    getComparisonsForPeptides(peptideIds),
    getPostsForPeptides(peptideIds, 4),
  ]);

  const breakdown = computeGoalStatusBreakdown(orderedPeptides);
  const references = buildGoalReferences(orderedPeptides);
  const citationTargets = buildGoalCitationTargets(orderedPeptides, references);

  const tableRows: GoalPeptideTableRow[] = orderedPeptides.map((peptide) => ({
    slug: peptide.slug,
    name: peptide.name,
    category: peptide.category,
    isPeptide: peptide.isPeptide,
    evidenceGrade: peptide.evidenceGrade,
    legalStatus: peptide.legalStatus,
    routeSummary: peptide.routes.join(" · ") || "—",
    costSummary: formatPeptideCostSummary(peptide.priceRanges),
    rxRequired: peptide.rxRequired,
  }));

  const presetPeptides = orderedPeptides.filter(
    (p) => p.reconstitutionPreset !== null,
  );

  const hasRelated =
    goal.relatedGoals.length > 0 ||
    relatedComparisons.length > 0 ||
    relatedPosts.length > 0 ||
    presetPeptides.length > 0 ||
    true;

  const toc = buildGoalToc(
    { ...goal, peptides: orderedPeptides },
    {
      hasRelated,
      referencesCount: references.length,
    },
  );

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Categories", href: "/categories" },
        { label: goal.name },
      ]}
      eyebrow="Category"
      title={`Peptides for ${goal.name}`}
      subtitle={goal.intro}
      headerMeta={
        <>
          <span
            data-testid="goal-compound-count"
            className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums"
          >
            {breakdown.total}{" "}
            {breakdown.total === 1 ? "compound" : "compounds"} compared
          </span>
          {breakdown.approved > 0 ? (
            <span className="inline-flex items-center rounded-full border border-status-approved-border bg-status-approved-bg px-3 py-1 font-mono text-[12px] text-status-approved-fg tabular-nums">
              {breakdown.approved} approved
            </span>
          ) : null}
          {breakdown.compoundable > 0 ? (
            <span className="inline-flex items-center rounded-full border border-status-compoundable-border bg-status-compoundable-bg px-3 py-1 font-mono text-[12px] text-status-compoundable-fg tabular-nums">
              {breakdown.compoundable} compoundable
            </span>
          ) : null}
          {breakdown.researchOnly > 0 ? (
            <span className="inline-flex items-center rounded-full border border-status-research-border bg-status-research-bg px-3 py-1 font-mono text-[12px] text-status-research-fg tabular-nums">
              {breakdown.researchOnly} research only
            </span>
          ) : null}
          {breakdown.restricted > 0 ? (
            <span className="inline-flex items-center rounded-full border border-status-restricted-border bg-status-restricted-bg px-3 py-1 font-mono text-[12px] text-status-restricted-fg tabular-nums">
              {breakdown.restricted} restricted
            </span>
          ) : null}
        </>
      }
      variant="health"
      author={goal.author}
      reviewer={goal.reviewer}
      lastReviewed={formatDisplayDate(goal.lastReviewed) ?? undefined}
      lastUpdated={formatDisplayDate(goal.updatedAt) ?? undefined}
      toc={toc}
      currentPath={`/categories/${goal.slug}`}
      beforeContent={
        catalogItems.length > 0 ? (
          <CatalogBrowser
            items={catalogItems}
            currentCategory={goal.slug}
            label={`Peptides for ${goal.name.toLowerCase()}`}
          />
        ) : undefined
      }
    >
      {/* 1. Compared table (approved medicines strictly first) */}
      {tableRows.length > 0 ? (
        <section
          id="compared-compounds"
          aria-labelledby="compared-compounds-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">At a glance</p>
              <h2
                id="compared-compounds-heading"
                className="heading-section mt-2"
              >
                Side by side, approved medicines first
              </h2>
            </div>
            <Link
              href="/methodology"
              prefetch={false}
              className="text-[14px] font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
            >
              How we graded evidence (A–D)
            </Link>
          </div>

          <GoalPeptidesTable rows={tableRows} goalName={goal.name} />

          <p className="text-[13.5px] leading-[1.55] text-eyebrow">
            Approved prescription medicines are listed before compoundable,
            research-only, and restricted substances. Cost ranges reflect
            neutral market figures with no seller links.
          </p>
        </section>
      ) : null}

      {/* 2. Editorial analysis sections (H2s map straight to StickyToc) */}
      <div className="card-surface p-5 sm:p-7">
        <MarkdownContent
          source={goal.body}
          autoLinks={autoLinks}
          citations={citationTargets}
        />
      </div>

      {/* 3. Data-driven related links (comparisons, guides, goals, tools) */}
      <section
        id="related-links"
        aria-labelledby="goal-related-heading"
        className="scroll-mt-24 space-y-6"
      >
        <div>
          <p className="eyebrow">Continue reading</p>
          <h2 id="goal-related-heading" className="heading-section mt-2">
            Related links &amp; tools
          </h2>
        </div>

        {relatedComparisons.length > 0 ? (
          <div className="space-y-3">
            <h3 className="heading-sub">Head-to-head comparisons</h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {relatedComparisons.map((item) => (
                <Link
                  key={item.id}
                  href={`/compare/${item.slug}`}
                  className="group card-interactive flex flex-col justify-between p-4 sm:p-5"
                >
                  <div>
                    <p className="font-serif text-[20px] text-ink transition-colors group-hover:text-primary">
                      {item.title}
                    </p>
                    <p className="mt-1.5 text-[14px] leading-[1.5] text-body">
                      {item.verdictSummary}
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                    Read comparison
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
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

        {goal.relatedGoals.length > 0 ? (
          <div className="space-y-3">
            <h3 className="heading-sub">Related categories</h3>
            <div className="flex flex-wrap gap-2.5">
              {goal.relatedGoals.map((related) => (
                <Link
                  key={related.id}
                  href={`/categories/${related.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-[14.5px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary"
                >
                  <span>{related.name}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          <h3 className="heading-sub">Related calculators &amp; tracker</h3>
          <div className="flex flex-wrap gap-2.5">
            {presetPeptides.slice(0, 3).map((peptide) => {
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

      {/* 4. FAQ */}
      {goal.faqs.length > 0 ? (
        <section
          id="faq"
          aria-labelledby="goal-faq-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Common questions</p>
            <h2 id="goal-faq-heading" className="heading-section mt-2">
              {goal.name} FAQ
            </h2>
          </div>
          <div className="card-surface px-5 py-2 sm:px-6">
            <FaqAccordion items={goal.faqs} />
          </div>
        </section>
      ) : null}

      {/* 5. References */}
      {references.length > 0 ? (
        <div id="references" className="scroll-mt-24">
          <ReferencesList references={references} />
        </div>
      ) : null}
    </PageShell>
  );
}
