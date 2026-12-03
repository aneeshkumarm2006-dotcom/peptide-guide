import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Calendar,
  Clock,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { FaqAccordion } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { PageShell } from "@/components/site/page-shell";
import { PeptideCard } from "@/components/site/peptide-card";
import { ReferencesList } from "@/components/site/references-list";
import { SiteImage } from "@/components/site/site-image";
import { serializeReconstitutionState, toQueryString } from "@/lib/calc";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  getComparisonsForPeptides,
  getGoalsForPeptides,
  getPeptideCalculatorPresets,
  type PostDetailDTO,
} from "@/lib/data/index";
import { MarkdownContent } from "@/lib/markdown/index";
import {
  buildPostCitationTargets,
  buildPostReferences,
  buildPostToc,
  getPostBasePath,
  getPostCollectionLabel,
  getPostEyebrowLabel,
} from "@/lib/posts/post-helpers";

export interface PostDetailViewProps {
  post: PostDetailDTO;
}

export async function PostDetailView({ post }: PostDetailViewProps) {
  const peptideIds = post.relatedPeptides.map((p) => p.id);
  const peptideSlugs = new Set(post.relatedPeptides.map((p) => p.slug));

  const [autoLinks, relatedGoals, relatedComparisons, allPresets] =
    await Promise.all([
      getAutoLinkCatalog(),
      getGoalsForPeptides(peptideIds),
      getComparisonsForPeptides(peptideIds),
      getPeptideCalculatorPresets(),
    ]);

  const matchingPresets = allPresets.filter((preset) =>
    peptideSlugs.has(preset.slug),
  );

  const references = buildPostReferences(post.studies);
  const citationTargets = buildPostCitationTargets(post.studies, references);

  const hasRelated =
    post.relatedPeptides.length > 0 ||
    relatedGoals.length > 0 ||
    relatedComparisons.length > 0 ||
    matchingPresets.length > 0 ||
    post.relatedPosts.length > 0 ||
    post.type === "news";

  const toc = buildPostToc(post, {
    hasRelated,
    referencesCount: references.length,
  });

  const basePath = getPostBasePath(post.type);
  const collectionLabel = getPostCollectionLabel(post.type);
  const publishedLabel = formatDisplayDate(post.publishedAt);
  const updatedLabel = formatDisplayDate(post.updatedAt);
  const reviewedLabel = formatDisplayDate(post.lastReviewed);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: collectionLabel, href: basePath },
        { label: post.title },
      ]}
      eyebrow={getPostEyebrowLabel(post.type)}
      title={post.title}
      subtitle={post.dek}
      headerMeta={
        <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] text-eyebrow">
          <span
            data-testid="post-author-meta"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-ink-2"
          >
            <UserRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {post.author ? (
              post.author.slug ? (
                <Link
                  href={`/authors/${post.author.slug}`}
                  prefetch={false}
                  className="font-medium text-primary hover:underline underline-offset-3"
                >
                  {post.author.name}
                  {post.author.credentials ? `, ${post.author.credentials}` : ""}
                </Link>
              ) : (
                <span>{post.author.name}</span>
              )
            ) : (
              <span>My Peptide Guide editorial desk</span>
            )}
          </span>

          {publishedLabel ? (
            <span
              data-testid="post-published-date"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper-2 px-3 py-1"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <time dateTime={post.publishedAt?.slice(0, 10)}>
                Published {publishedLabel}
              </time>
            </span>
          ) : null}

          {updatedLabel ? (
            <span
              data-testid="post-updated-date"
              className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1"
            >
              <time dateTime={post.updatedAt.slice(0, 10)}>
                Updated {updatedLabel}
              </time>
            </span>
          ) : null}

          <span
            data-testid="post-read-time"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-ink-2 tabular-nums"
          >
            <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {post.readingTimeMinutes} min read
          </span>
        </div>
      }
      variant="health"
      author={post.author}
      reviewer={post.reviewer}
      lastReviewed={reviewedLabel ?? undefined}
      lastUpdated={updatedLabel ?? undefined}
      toc={toc}
      currentPath={`${basePath}/${post.slug}`}
    >
      {/* Cover diagram / image (with required alt text) */}
      {post.coverImage ? (
        <figure className="card-surface overflow-hidden p-4 sm:p-5 space-y-2.5">
          <div className="overflow-hidden rounded-xl border border-border-subtle bg-paper">
            <SiteImage
              src={post.coverImage.publicId}
              alt={post.coverImage.alt}
              width={post.coverImage.width ?? 720}
              height={post.coverImage.height ?? 260}
              className="h-auto w-full"
            />
          </div>
          {post.coverImage.caption ? (
            <figcaption className="text-[13px] leading-[1.5] text-eyebrow">
              {post.coverImage.caption}
            </figcaption>
          ) : null}
        </figure>
      ) : null}

      {/* TL;DR / Key takeaways */}
      {post.keyTakeaways.length > 0 ? (
        <div id="tldr" className="scroll-mt-24">
          <KeyTakeaways
            eyebrow="TL;DR"
            title="Key takeaways"
            items={post.keyTakeaways}
          />
        </div>
      ) : null}

      {/* Main Markdown body with first-mention auto-links and inline citations */}
      <div className="card-surface p-5 sm:p-7">
        <MarkdownContent
          source={post.body}
          autoLinks={autoLinks}
          citations={citationTargets}
        />
      </div>

      {/* Data-driven related links (profiles, goals, comparisons, calculators, posts) */}
      {hasRelated ? (
        <section
          id="related-reading"
          aria-labelledby="related-reading-heading"
          className="scroll-mt-24 space-y-6"
        >
          <div>
            <p className="eyebrow">Continue reading</p>
            <h2 id="related-reading-heading" className="heading-section mt-2">
              Related reading &amp; tools
            </h2>
          </div>

          {post.relatedPeptides.length > 0 ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Compounds referenced</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {post.relatedPeptides.map((peptide) => (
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
            </div>
          ) : null}

          {relatedComparisons.length > 0 ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Related comparisons</h3>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {relatedComparisons.map((comp) => (
                  <Link
                    key={comp.id}
                    href={`/compare/${comp.slug}`}
                    className="group card-interactive flex flex-col justify-between p-4 sm:p-5"
                  >
                    <div>
                      <p className="font-serif text-[20px] text-ink transition-colors group-hover:text-primary">
                        {comp.title}
                      </p>
                      <p className="mt-1.5 text-[14px] leading-[1.5] text-body">
                        {comp.verdictSummary}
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

          {relatedGoals.length > 0 ||
          matchingPresets.length > 0 ||
          post.type === "news" ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Goals &amp; reference tools</h3>
              <div className="flex flex-wrap gap-2.5">
                {relatedGoals.map((goal) => (
                  <Link
                    key={goal.id}
                    href={`/categories/${goal.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-[14px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary"
                  >
                    <span>Peptides for {goal.name}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ))}

                {matchingPresets.slice(0, 2).map((preset) => {
                  const href = `/tools/reconstitution-calculator?${toQueryString({
                    peptide: preset.slug,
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
                      key={preset.slug}
                      href={href}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper-2 px-4 py-2 text-[14px] font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      <Calculator
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>{preset.name} calculator</span>
                    </Link>
                  );
                })}

                {post.type === "news" ? (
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
                ) : null}
              </div>
            </div>
          ) : null}

          {post.relatedPosts.length > 0 ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Related guides &amp; updates</h3>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {post.relatedPosts.map((related) => {
                  const href =
                    related.type === "news"
                      ? `/news/${related.slug}`
                      : `/guides/${related.slug}`;
                  return (
                    <Link
                      key={related.id}
                      href={href}
                      className="group card-interactive flex flex-col justify-between p-4 sm:p-5"
                    >
                      <div>
                        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-primary">
                          {related.type === "news" ? "News update" : "Guide"}
                        </p>
                        <p className="mt-1.5 font-serif text-[20px] leading-[1.22] text-ink transition-colors group-hover:text-primary">
                          {related.title}
                        </p>
                        <p className="mt-1.5 text-[14px] leading-[1.5] text-body">
                          {related.dek}
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                        {related.type === "news" ? "Read update" : "Read guide"}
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
        </section>
      ) : null}

      {/* FAQ */}
      {post.faqs.length > 0 ? (
        <section
          id="faq"
          aria-labelledby="post-faq-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Common questions</p>
            <h2 id="post-faq-heading" className="heading-section mt-2">
              Frequently asked questions
            </h2>
          </div>
          <div className="card-surface px-5 py-2 sm:px-6">
            <FaqAccordion items={post.faqs} />
          </div>
        </section>
      ) : null}

      {/* References */}
      {references.length > 0 ? (
        <div id="references" className="scroll-mt-24">
          <ReferencesList references={references} />
        </div>
      ) : null}
    </PageShell>
  );
}
