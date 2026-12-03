import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { ReferencesList } from "@/components/site/references-list";
import type { TocItem } from "@/components/site/sticky-toc";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  getComparisonsForPeptide,
} from "@/lib/data/index";
import {
  getAlternativesBySlug,
  getAlternativesSlugs,
} from "@/lib/data/alternatives";
import { getStudiesByPmids } from "@/lib/data/research";
import { MarkdownContent, extractMarkdownToc } from "@/lib/markdown/index";
import {
  buildPostCitationTargets,
  buildPostReferences,
} from "@/lib/posts/post-helpers";
import { extractCitedPmids } from "@/lib/research/research-helpers";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface AlternativesPageProps {
  params: Promise<{ slug: string }>;
}

function alternativesHref(slug: string): string {
  return `/peptides/${slug}/alternatives`;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getAlternativesSlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  // No alternatives page is published yet: this placeholder renders as a 404.
  return [{ slug: "semaglutide" }];
}

export async function generateMetadata({
  params,
}: AlternativesPageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await getAlternativesBySlug(slug);
  if (!page) {
    return { title: "Alternatives not found" };
  }
  return {
    title: `Alternatives to ${page.peptide.name}`,
    description:
      page.metaDescription?.trim() ||
      `Other compounds listed in the same categories as ${page.peptide.name}, with approved medicines first and the evidence grade for each.`,
    alternates: {
      canonical: absoluteUrl(alternativesHref(page.peptide.slug)),
    },
  };
}

export default async function AlternativesPage({ params }: AlternativesPageProps) {
  const { slug } = await params;
  const [page, autoLinks] = await Promise.all([
    getAlternativesBySlug(slug),
    getAutoLinkCatalog(),
  ]);
  if (!page) notFound();

  const { peptide, candidates } = page;
  const [comparisons, citedStudies] = await Promise.all([
    getComparisonsForPeptide(peptide.id),
    getStudiesByPmids(extractCitedPmids(page.body)),
  ]);
  const references = buildPostReferences(citedStudies);
  const citationTargets = buildPostCitationTargets(citedStudies, references);

  const toc: TocItem[] = [
    ...extractMarkdownToc(page.body, 2),
    { id: "same-goals", label: "In the same categories" },
    ...(comparisons.length > 0
      ? [{ id: "comparisons", label: "Side-by-side comparisons" }]
      : []),
    ...(references.length > 0 ? [{ id: "references", label: "References" }] : []),
  ];

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Peptides", href: "/peptides" },
        { label: peptide.name, href: `/peptides/${peptide.slug}` },
        { label: "Alternatives" },
      ]}
      eyebrow="Same category, different compound"
      title={`Alternatives to ${peptide.name}`}
      subtitle={`Other compounds listed in the same categories as ${peptide.name}, approved medicines first. This compares evidence. It is not advice to switch.`}
      headerMeta={
        <div className="flex flex-wrap items-center gap-2">
          <EvidenceGradeBadge grade={peptide.evidenceGrade} showLabel />
          <LegalStatusBadge status={peptide.legalStatus} />
        </div>
      }
      variant="health"
      reviewer={peptide.reviewer}
      author={peptide.author}
      lastReviewed={formatDisplayDate(peptide.lastReviewed) ?? undefined}
      lastUpdated={formatDisplayDate(peptide.updatedAt) ?? undefined}
      toc={toc}
      currentPath={alternativesHref(peptide.slug)}
    >
      <div className="card-surface p-5 sm:p-7">
        <MarkdownContent
          source={page.body}
          autoLinks={autoLinks}
          currentEntity={{ type: "peptide", slug: peptide.slug }}
          citations={citationTargets}
          suppressCalculatorEmbed
        />
      </div>

      <section
        id="same-goals"
        aria-labelledby="same-goals-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div>
          <p className="eyebrow">From the categories</p>
          <h2 id="same-goals-heading" className="heading-section mt-2">
            In the same categories
          </h2>
          <p className="sub prose-measure mt-2">
            These compounds share at least one category with {peptide.name}.
            Approved medicines come first, then the ones with the most categories in
            common. Sharing a category does not make two compounds interchangeable.
          </p>
        </div>

        <div
          tabIndex={0}
          className="w-full overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <table
            data-testid="alternatives-table"
            className="w-full border-collapse text-left text-[14.5px] leading-[1.5]"
          >
            <caption className="sr-only">
              Compounds that share a category with {peptide.name}
            </caption>
            <thead className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
              <tr>
                <th scope="col" className="min-w-[11rem] px-4 py-3 font-medium">
                  Compound
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 font-medium whitespace-nowrap">
                  Evidence
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Shared categories
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {candidates.map((candidate) => (
                <tr key={candidate.slug}>
                  <th scope="row" className="px-4 py-3.5 text-left align-top">
                    <Link
                      href={`/peptides/${candidate.slug}`}
                      prefetch={false}
                      className="font-medium text-ink hover:text-primary"
                    >
                      {candidate.name}
                    </Link>
                    <span className="mt-1 block font-mono text-[12px] font-normal text-eyebrow">
                      {candidate.category}
                    </span>
                  </th>
                  <td className="px-4 py-3.5 align-top">
                    <LegalStatusBadge status={candidate.legalStatus} size="sm" />
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <EvidenceGradeBadge grade={candidate.evidenceGrade} size="sm" />
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <ul className="flex flex-wrap gap-x-3 gap-y-1">
                      {candidate.sharedGoals.map((goal) => (
                        <li key={goal.slug}>
                          <Link
                            href={`/categories/${goal.slug}`}
                            prefetch={false}
                            className="text-[13.5px] font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                          >
                            {goal.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {comparisons.length > 0 ? (
        <section
          id="comparisons"
          aria-labelledby="alt-comparisons-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Head to head</p>
            <h2 id="alt-comparisons-heading" className="heading-section mt-2">
              Side-by-side comparisons
            </h2>
          </div>
          <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {comparisons.map((comparison) => (
              <li key={comparison.slug}>
                <Link
                  href={`/compare/${comparison.slug}`}
                  prefetch={false}
                  className="group card-interactive flex h-full items-center justify-between gap-3 p-4"
                >
                  <span className="font-serif text-[19px] text-ink group-hover:text-primary">
                    {comparison.title}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {references.length > 0 ? (
        <section id="references" className="scroll-mt-24">
          <ReferencesList references={references} />
        </section>
      ) : null}

      <div>
        <Link
          href={`/peptides/${peptide.slug}`}
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-primary hover:text-primary-hover"
        >
          <span>Back to the {peptide.name} profile</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </PageShell>
  );
}
