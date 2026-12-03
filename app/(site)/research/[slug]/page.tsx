import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink } from "lucide-react";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { ReferencesList } from "@/components/site/references-list";
import type { TocItem } from "@/components/site/sticky-toc";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
} from "@/lib/data/index";
import {
  getResearchSummaryBySlug,
  getResearchSummarySlugs,
} from "@/lib/data/research";
import { MarkdownContent, extractMarkdownToc } from "@/lib/markdown/index";
import {
  buildPostCitationTargets,
  buildPostReferences,
} from "@/lib/posts/post-helpers";
import { researchHref, studyTypeLabel } from "@/lib/research/research-helpers";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface ResearchPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getResearchSummarySlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  // No summary is published yet: this placeholder renders as a 404.
  return [{ slug: "step-1-wilding-2021" }];
}

export async function generateMetadata({
  params,
}: ResearchPageProps): Promise<Metadata> {
  const { slug } = await params;
  const research = await getResearchSummaryBySlug(slug);
  if (!research) {
    return { title: "Research summary not found" };
  }
  return {
    title: research.headline,
    description:
      research.metaDescription?.trim() ||
      `A plain-English summary of ${research.shortName ?? research.headline}: who was studied, what was measured and what the results do and do not show.`,
    alternates: {
      canonical: absoluteUrl(researchHref(research.slug)),
    },
  };
}

export default async function ResearchSummaryPage({ params }: ResearchPageProps) {
  const { slug } = await params;
  const [research, autoLinks] = await Promise.all([
    getResearchSummaryBySlug(slug),
    getAutoLinkCatalog(),
  ]);
  if (!research) notFound();

  const { study } = research;
  const referencedStudies = [study, ...research.citedStudies];
  const references = buildPostReferences(referencedStudies);
  const citationTargets = buildPostCitationTargets(referencedStudies, references);

  const toc: TocItem[] = [
    { id: "at-a-glance", label: "At a glance" },
    ...extractMarkdownToc(research.summary, 2),
    { id: "references", label: "References" },
  ];

  const studyLinks = [
    study.pmid
      ? {
          label: `PubMed ${study.pmid}`,
          href: `https://pubmed.ncbi.nlm.nih.gov/${study.pmid}/`,
        }
      : null,
    study.doi
      ? { label: `DOI ${study.doi}`, href: `https://doi.org/${study.doi}` }
      : null,
  ].filter((item): item is { label: string; href: string } => item !== null);

  const facts: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "Design", value: studyTypeLabel(study.type) },
    { label: "Participants", value: study.sampleSize, mono: true },
    ...(study.journal
      ? [{ label: "Published in", value: `${study.journal}, ${study.year}` }]
      : [{ label: "Published", value: String(study.year), mono: true }]),
    ...(study.authors ? [{ label: "Authors", value: study.authors }] : []),
  ];

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Research", href: "/research" },
        { label: research.shortName ?? research.headline },
      ]}
      eyebrow="Research summary"
      title={research.headline}
      subtitle={research.metaDescription}
      headerMeta={
        research.peptideDetails.length > 0 ? (
          <>
            {research.peptideDetails.map((peptide) => (
              <Link
                key={peptide.slug}
                href={`/peptides/${peptide.slug}`}
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[13px] font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
              >
                <span>{peptide.name}</span>
                <LegalStatusBadge status={peptide.legalStatus} size="sm" />
              </Link>
            ))}
          </>
        ) : undefined
      }
      variant="health"
      lastUpdated={formatDisplayDate(research.updatedAt) ?? undefined}
      toc={toc}
      currentPath={researchHref(research.slug)}
    >
      <section
        id="at-a-glance"
        aria-labelledby="research-glance-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div>
          <p className="eyebrow">The paper</p>
          <h2 id="research-glance-heading" className="heading-section mt-2">
            At a glance
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-6">
          <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.label} className="min-w-0">
                <dt className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  {fact.label}
                </dt>
                <dd
                  className={
                    fact.mono
                      ? "mt-1 font-mono text-[15px] text-ink tabular-nums"
                      : "mt-1 text-[15px] leading-[1.5] text-ink"
                  }
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
          {studyLinks.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-border-subtle pt-4 text-[13.5px]">
              {studyLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-primary hover:text-primary-hover hover:underline underline-offset-3"
                >
                  {link.label}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ))}
            </div>
          ) : null}
          <div className="mt-5 border-t border-border-subtle pt-4">
            <p className="eyebrow">As the paper reports it</p>
            <p className="prose-measure mt-2 text-[15px] leading-[1.62] text-ink-2">
              {study.finding}
            </p>
          </div>
        </div>
      </section>

      <div className="card-surface p-5 sm:p-7">
        <MarkdownContent
          source={research.summary}
          autoLinks={autoLinks}
          citations={citationTargets}
          suppressCalculatorEmbed
        />
      </div>

      <section id="references" className="scroll-mt-24">
        <ReferencesList references={references} />
      </section>

      <section aria-labelledby="research-more-heading" className="space-y-4">
        <div>
          <p className="eyebrow">Keep reading</p>
          <h2 id="research-more-heading" className="heading-section mt-2">
            More on this topic
          </h2>
        </div>
        <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {research.peptideDetails.map((peptide) => (
            <li key={peptide.slug}>
              <Link
                href={`/peptides/${peptide.slug}`}
                prefetch={false}
                className="group card-interactive flex h-full items-center justify-between gap-3 p-4"
              >
                <span className="font-serif text-[19px] text-ink group-hover:text-primary">
                  {peptide.name} profile
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/research"
              prefetch={false}
              className="group card-interactive flex h-full items-center justify-between gap-3 p-4"
            >
              <span className="font-serif text-[19px] text-ink group-hover:text-primary">
                All research summaries
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            </Link>
          </li>
        </ul>
      </section>
    </PageShell>
  );
}
