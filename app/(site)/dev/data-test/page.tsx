import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { FaqAccordion } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { PeptideCard } from "@/components/site/peptide-card";
import {
  QuickFactsTable,
  type QuickFactRow,
} from "@/components/site/quick-facts-table";
import {
  ReferencesList,
  type ReferenceItem,
} from "@/components/site/references-list";
import { SiteImage } from "@/components/site/site-image";
import type { TocItem } from "@/components/site/sticky-toc";
import { StudyTable, type StudyRow } from "@/components/site/study-table";
import {
  formatCheckedLabel,
  formatDisplayDate,
  formatUpdatedLabel,
  getAutoLinkCatalog,
  getGlossaryTermBySlug,
  getGoalBySlug,
  getPeptideBySlug,
  getPostBySlug,
  getPublishedRedirects,
  getSiteStats,
} from "@/lib/data/index";
import { MarkdownContent } from "@/lib/markdown/index";

export const instant = false;

export const metadata: Metadata = {
  title: "Data layer test page",
  description:
    "Dev-only Stage 3 verification page rendering seeded MongoDB documents through lib/data, lib/markdown, and SiteImage.",
  robots: {
    index: false,
    follow: false,
  },
};

const PAGE_TOC: readonly TocItem[] = [
  { id: "computed-stats", label: "Computed database stats" },
  { id: "seeded-peptide", label: "Seeded peptide" },
  { id: "seeded-goal", label: "Seeded goal" },
  { id: "seeded-glossary", label: "Seeded glossary term" },
  { id: "seeded-post", label: "Seeded post & image" },
  { id: "cached-redirects", label: "Cached redirects" },
];

export default async function DevDataTestPage() {
  await connection();

  if (
    process.env.NODE_ENV === "production" &&
    process.env.ENABLE_DEV_PREVIEW !== "1"
  ) {
    notFound();
  }

  const [peptide, goal, glossaryTerm, post, stats, autoLinks, redirects] =
    await Promise.all([
      getPeptideBySlug("semaglutide"),
      getGoalBySlug("weight-loss"),
      getGlossaryTermBySlug("reconstitution"),
      getPostBySlug("how-to-reconstitute-peptides", "guide"),
      getSiteStats(),
      getAutoLinkCatalog(),
      getPublishedRedirects(),
    ]);

  const quickFacts: QuickFactRow[] = peptide
    ? [
        { label: "Category", value: peptide.category },
        {
          label: "Peptide class",
          value: peptide.isPeptide
            ? (peptide.chemicalClass ?? "Peptide")
            : "Not a peptide",
        },
        { label: "Route", value: peptide.routes.join(" · ") },
        { label: "Half-life", value: peptide.halfLife, mono: true },
        { label: "Dry / unopened storage", value: peptide.storageDry },
        { label: "In-use storage", value: peptide.storageMixed },
        {
          label: "Prescription required",
          value: peptide.rxRequired ? "Yes" : "No",
        },
        { label: "WADA status", value: peptide.wadaStatus },
      ]
    : [];

  const studyRows: StudyRow[] = (peptide?.studies ?? []).map((study) => ({
    id: study.id,
    studyName: study.shortName ?? study.title,
    year: study.year,
    type: study.type,
    sampleSize: study.sampleSize,
    finding: study.finding,
    pmid: study.pmid ?? undefined,
    doi: study.doi ?? undefined,
  }));

  const referenceItems: ReferenceItem[] = (peptide?.studies ?? []).map(
    (study) => ({
      id: study.id,
      authors: study.authors ?? study.shortName ?? "Cited study",
      title: study.title,
      source: study.journal ?? "Peer-reviewed publication",
      year: study.year,
      pmid: study.pmid ?? undefined,
      doi: study.doi ?? undefined,
      url: study.url,
    }),
  );

  const updatedDateLabel =
    formatDisplayDate(stats.latestUpdatedAt) ?? "Not available";

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Data layer test" },
      ]}
      eyebrow="Stage 3 · Dev-only verification"
      title="Seeded data layer and Markdown test"
      subtitle="Renders sample documents from MongoDB exclusively through cached lib/data helpers, unified Markdown custom blocks, auto-linking, and the Cloudinary/local image loader. Returns HTTP 404 in production."
      headerMeta={
        peptide ? (
          <>
            <LegalStatusBadge status={peptide.legalStatus} size="sm" />
            <EvidenceGradeBadge
              grade={peptide.evidenceGrade}
              showLabel
              size="sm"
            />
          </>
        ) : null
      }
      variant="health"
      author={peptide?.author ?? null}
      reviewer={peptide?.reviewer ?? null}
      lastReviewed={formatDisplayDate(peptide?.lastReviewed) ?? undefined}
      lastUpdated={updatedDateLabel}
      toc={PAGE_TOC}
      currentPath="/dev/data-test"
    >
      {/* 1. Computed Stats */}
      <section id="computed-stats" className="scroll-mt-24 space-y-4">
        <div>
          <p className="eyebrow">01 · Computed numbers</p>
          <h2 className="heading-section mt-2">Site statistics from MongoDB</h2>
          <p className="sub mt-2 prose-measure">
            Every count and freshness date below comes directly from{" "}
            <code className="font-mono text-[14px]">getSiteStats()</code>, never
            typed into static copy.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card-surface p-4">
            <p className="eyebrow">Peptides</p>
            <p className="mt-1 font-mono text-[26px] font-medium text-ink">
              {stats.totalPeptides}
            </p>
          </div>
          <div className="card-surface p-4">
            <p className="eyebrow">Goals</p>
            <p className="mt-1 font-mono text-[26px] font-medium text-ink">
              {stats.totalGoals}
            </p>
          </div>
          <div className="card-surface p-4">
            <p className="eyebrow">Glossary terms</p>
            <p className="mt-1 font-mono text-[26px] font-medium text-ink">
              {stats.totalGlossaryTerms}
            </p>
          </div>
          <div className="card-surface p-4">
            <p className="eyebrow">Guides</p>
            <p className="mt-1 font-mono text-[26px] font-medium text-ink">
              {stats.totalGuides}
            </p>
          </div>
        </div>

        <div className="card-surface flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-[14px] text-ink-2">
          <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[12.5px]">
            <span>Approved: {stats.legalStatusCounts.approved}</span>
            <span>Compoundable: {stats.legalStatusCounts.compoundable}</span>
            <span>Research only: {stats.legalStatusCounts["research-only"]}</span>
            <span>Restricted: {stats.legalStatusCounts.restricted}</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[12px] text-eyebrow">
            <span>
              {formatCheckedLabel(stats.latestRegulatoryCheckedDate) ??
                "Regulatory pending"}
            </span>
            <span>
              {formatUpdatedLabel(stats.latestUpdatedAt) ?? "Updated —"}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Seeded Peptide */}
      <section id="seeded-peptide" className="scroll-mt-24 space-y-6">
        <div>
          <p className="eyebrow">02 · Peptide profile</p>
          <h2 className="heading-section mt-2">
            {peptide ? peptide.name : "Peptide not seeded"}
          </h2>
        </div>

        {peptide ? (
          <div className="space-y-6">
            <p className="sub prose-measure">{peptide.summary}</p>

            {peptide.keyTakeaways.length > 0 ? (
              <KeyTakeaways
                title={`${peptide.name} at a glance`}
                items={peptide.keyTakeaways}
              />
            ) : null}

            <QuickFactsTable
              title={`${peptide.name} quick facts`}
              subtitle={
                peptide.sample
                  ? "Sample seed document (sample: true)"
                  : undefined
              }
              legalStatus={peptide.legalStatus}
              rows={quickFacts}
            />

            <div className="card-surface p-5 sm:p-6">
              <p className="eyebrow mb-4">Rendered Markdown body</p>
              <MarkdownContent
                source={peptide.body}
                autoLinks={autoLinks}
                currentEntity={{ type: "peptide", slug: peptide.slug }}
              />
            </div>

            {studyRows.length > 0 ? (
              <div className="space-y-3">
                <h3 className="heading-sub">Linked published studies</h3>
                <StudyTable studies={studyRows} />
              </div>
            ) : null}

            {peptide.priceRanges.length > 0 ? (
              <div className="card-surface p-5 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="heading-sub">Price ranges</h3>
                  {peptide.priceCheckedDate ? (
                    <span className="font-mono text-[12px] text-eyebrow">
                      {formatCheckedLabel(peptide.priceCheckedDate)}
                    </span>
                  ) : null}
                </div>
                <ul className="space-y-2 text-[14.5px] text-body">
                  {peptide.priceRanges.map((range) => (
                    <li
                      key={range.channel}
                      className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border-subtle pt-2 first:border-t-0 first:pt-0"
                    >
                      <span className="font-medium text-ink">
                        {range.channel}
                      </span>
                      <span className="font-mono text-[13.5px] text-ink-2">
                        ${range.lowUsd.toLocaleString("en-US")}–$
                        {range.highUsd.toLocaleString("en-US")} {range.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {peptide.faqs.length > 0 ? (
              <div className="card-surface p-5 sm:p-6">
                <p className="eyebrow mb-2">Peptide FAQ</p>
                <FaqAccordion items={peptide.faqs} />
              </div>
            ) : null}

            {referenceItems.length > 0 ? (
              <ReferencesList references={referenceItems} />
            ) : null}
          </div>
        ) : (
          <p className="text-body">
            Run <code className="font-mono">pnpm seed</code> to populate sample
            documents.
          </p>
        )}
      </section>

      {/* 3. Seeded Goal */}
      <section id="seeded-goal" className="scroll-mt-24 space-y-5">
        <div>
          <p className="eyebrow">03 · Goal hub</p>
          <h2 className="heading-section mt-2">
            {goal ? `${goal.name} (${goal.peptideCount})` : "Goal not seeded"}
          </h2>
        </div>

        {goal ? (
          <div className="space-y-5">
            <p className="sub prose-measure">{goal.intro}</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {goal.peptides.map((item) => (
                <PeptideCard
                  key={item.id}
                  name={item.name}
                  slug={item.slug}
                  category={item.category}
                  summary={item.summary}
                  legalStatus={item.legalStatus}
                  evidenceGrade={item.evidenceGrade}
                  isPeptide={item.isPeptide}
                  route={item.routes.join(" / ")}
                  halfLife={item.halfLife}
                />
              ))}
            </div>
            <div className="card-surface p-5 sm:p-6">
              <MarkdownContent source={goal.body} autoLinks={autoLinks} />
            </div>
          </div>
        ) : null}
      </section>

      {/* 4. Seeded Glossary Term */}
      <section id="seeded-glossary" className="scroll-mt-24 space-y-4">
        <div>
          <p className="eyebrow">04 · Glossary term</p>
          <h2 className="heading-section mt-2">
            {glossaryTerm ? glossaryTerm.term : "Glossary term not seeded"}
          </h2>
        </div>

        {glossaryTerm ? (
          <div className="card-surface space-y-4 p-5 sm:p-6">
            {glossaryTerm.aka.length > 0 ? (
              <p className="font-mono text-[12px] text-eyebrow">
                Also known as: {glossaryTerm.aka.join(", ")}
              </p>
            ) : null}
            <p className="text-[16px] font-medium leading-[1.6] text-ink">
              {glossaryTerm.definition}
            </p>
            {glossaryTerm.workedExample ? (
              <p className="rounded-xl border border-border-subtle bg-paper-2 px-4 py-3 text-[14.5px] leading-[1.55] text-ink-2">
                <span className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-primary">
                  Worked example:{" "}
                </span>
                {glossaryTerm.workedExample}
              </p>
            ) : null}
            <MarkdownContent
              source={glossaryTerm.body}
              autoLinks={autoLinks}
              currentEntity={{ type: "glossary", slug: glossaryTerm.slug }}
            />
          </div>
        ) : null}
      </section>

      {/* 5. Seeded Post & Image Loader */}
      <section id="seeded-post" className="scroll-mt-24 space-y-4">
        <div>
          <p className="eyebrow">05 · Guide post & image loader</p>
          <h2 className="heading-section mt-2">
            {post ? post.title : "Post not seeded"}
          </h2>
        </div>

        {post ? (
          <div className="card-surface space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-3 font-mono text-[12px] text-eyebrow">
              <span className="uppercase">{post.type}</span>
              <span>·</span>
              <span>{post.readingTimeMinutes} min read</span>
              {post.publishedAt ? (
                <>
                  <span>·</span>
                  <span>Published {formatDisplayDate(post.publishedAt)}</span>
                </>
              ) : null}
            </div>
            <p className="sub prose-measure">{post.dek}</p>

            {post.coverImage ? (
              <figure className="space-y-2">
                <div className="overflow-hidden rounded-xl border border-border bg-paper">
                  <SiteImage
                    src={post.coverImage.publicId}
                    alt={post.coverImage.alt}
                    width={post.coverImage.width ?? 720}
                    height={post.coverImage.height ?? 220}
                    className="h-auto w-full"
                  />
                </div>
                {post.coverImage.caption ? (
                  <figcaption className="text-[13px] text-eyebrow">
                    {post.coverImage.caption}
                  </figcaption>
                ) : null}
              </figure>
            ) : null}

            <MarkdownContent source={post.body} autoLinks={autoLinks} />
          </div>
        ) : null}
      </section>

      {/* 6. Cached Redirects */}
      <section id="cached-redirects" className="scroll-mt-24 space-y-4">
        <div>
          <p className="eyebrow">06 · Cached proxy redirects</p>
          <h2 className="heading-section mt-2">Active redirect rules</h2>
        </div>

        <div className="card-surface p-5 sm:p-6">
          {redirects.length > 0 ? (
            <ul className="space-y-2 font-mono text-[13px] text-ink-2">
              {redirects.map((rule) => (
                <li key={rule.from} className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-paper-2 px-2 py-0.5 text-primary">
                    {rule.code}
                  </span>
                  <span>{rule.from}</span>
                  <span aria-hidden="true">-&gt;</span>
                  <span className="text-ink">{rule.to}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14.5px] text-body">No redirects seeded.</p>
          )}
        </div>
      </section>
    </PageShell>
  );
}
