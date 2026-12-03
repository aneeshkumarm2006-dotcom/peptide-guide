import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink, Scale, ShieldAlert } from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import {
  formatCheckedLabel,
  formatDisplayDate,
  getAutoLinkCatalog,
  getCostExplainerBySlug,
  getCostExplainerSlugs,
} from "@/lib/data/index";
import { MarkdownContent } from "@/lib/markdown/index";
import { costHref } from "@/lib/peptides/cost";
import { formatUsdRange } from "@/lib/peptides/profile-sections";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface CostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getCostExplainerSlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  // No cost page is published yet: this placeholder renders as a 404.
  return [{ slug: "semaglutide" }];
}

function sourceName(range: { sourceLabel?: string; sourceUrl?: string }): string {
  if (range.sourceLabel?.trim()) return range.sourceLabel.trim();
  if (!range.sourceUrl) return "Source";
  try {
    return new URL(range.sourceUrl).hostname.replace(/^www\./, "");
  } catch {
    return "Source";
  }
}

export async function generateMetadata({
  params,
}: CostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const peptide = await getCostExplainerBySlug(slug);
  if (!peptide) {
    return { title: "Cost explainer not found" };
  }
  return {
    title: `${peptide.name} cost: typical price ranges`,
    description:
      peptide.costMetaDescription?.trim() ||
      `What ${peptide.name} costs, shown as ranges from public, non-seller sources with the date they were checked.`,
    alternates: {
      canonical: absoluteUrl(costHref(peptide.slug)),
    },
  };
}

export default async function CostExplainerPage({ params }: CostPageProps) {
  const { slug } = await params;
  const [peptide, autoLinks] = await Promise.all([
    getCostExplainerBySlug(slug),
    getAutoLinkCatalog(),
  ]);
  if (!peptide) notFound();

  const checkedLabel = formatCheckedLabel(peptide.priceCheckedDate);
  const regulatory = peptide.regulatoryEntry;

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Peptides", href: "/peptides" },
        { label: peptide.name, href: `/peptides/${peptide.slug}` },
        { label: "Cost" },
      ]}
      eyebrow="Cost explainer"
      title={`${peptide.name} cost: typical price ranges`}
      subtitle={`Price ranges for ${peptide.name} from public, non-seller sources, with the date each was checked. No sellers, clinics or pharmacies are listed.`}
      headerMeta={
        <div className="flex flex-wrap items-center gap-2">
          <EvidenceGradeBadge grade={peptide.evidenceGrade} showLabel />
          <LegalStatusBadge status={peptide.legalStatus} />
          {checkedLabel ? (
            <span
              data-testid="cost-checked"
              className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow"
            >
              {checkedLabel}
            </span>
          ) : null}
        </div>
      }
      variant="health"
      reviewer={peptide.reviewer}
      author={peptide.author}
      lastReviewed={formatDisplayDate(peptide.lastReviewed) ?? undefined}
      lastUpdated={formatDisplayDate(peptide.updatedAt) ?? undefined}
      currentPath={costHref(peptide.slug)}
    >
      <section
        id="price-ranges"
        aria-labelledby="cost-ranges-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Neutral cost context</p>
            <h2 id="cost-ranges-heading" className="heading-section mt-2">
              Price ranges
            </h2>
          </div>
          {checkedLabel ? (
            <span className="font-mono text-[12.5px] text-eyebrow">
              {checkedLabel}
            </span>
          ) : null}
        </div>

        <div
          tabIndex={0}
          className="w-full overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <table
            data-testid="cost-table"
            className="w-full border-collapse text-left text-[14.5px] leading-[1.5]"
          >
            <caption className="sr-only">
              Price ranges for {peptide.name} by channel, with the source of
              each range
            </caption>
            <thead className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Channel
                </th>
                <th scope="col" className="px-4 py-3 font-medium whitespace-nowrap">
                  Typical range
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Context
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Source
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {peptide.priceRanges.map((range, index) => (
                <tr key={`${range.channel}-${index}`}>
                  <th
                    scope="row"
                    className="px-4 py-3.5 text-left align-top font-medium text-ink"
                  >
                    {range.channel}
                  </th>
                  <td className="px-4 py-3.5 align-top font-mono text-[13.5px] font-medium text-ink-2 whitespace-nowrap tabular-nums">
                    {formatUsdRange(range.lowUsd, range.highUsd)} {range.unit}
                  </td>
                  <td className="px-4 py-3.5 align-top text-body">
                    {range.notes ?? "—"}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    {range.sourceUrl ? (
                      <a
                        href={range.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                      >
                        <span>{sourceName(range)}</span>
                        <ExternalLink
                          className="h-3 w-3 shrink-0 self-center"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <span className="text-eyebrow">{sourceName(range)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-[13.5px] leading-[1.55] text-eyebrow">
          Ranges are shown for reference only. My Peptide Guide sells nothing,
          lists no sellers, clinics or pharmacies, and carries no affiliate
          links.
        </p>
      </section>

      <section
        id="what-it-covers"
        aria-labelledby="cost-notes-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div>
          <p className="eyebrow">Reading the numbers</p>
          <h2 id="cost-notes-heading" className="heading-section mt-2">
            What the ranges cover
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-7">
          <MarkdownContent
            source={peptide.costNotes ?? ""}
            autoLinks={autoLinks}
            currentEntity={{ type: "peptide", slug: peptide.slug }}
            suppressCalculatorEmbed
          />
        </div>
      </section>

      <section
        id="legal-context"
        aria-labelledby="cost-legal-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div>
          <p className="eyebrow">Know the rules</p>
          <h2 id="cost-legal-heading" className="heading-section mt-2">
            Legal status
          </h2>
        </div>
        <div className="card-surface space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <LegalStatusBadge status={peptide.legalStatus} />
            {regulatory?.checkedDate ? (
              <span className="font-mono text-[12.5px] text-eyebrow">
                {formatCheckedLabel(regulatory.checkedDate)}
              </span>
            ) : null}
          </div>
          {regulatory?.compoundingSummary ? (
            <p className="prose-measure text-[15px] leading-[1.62] text-ink-2">
              {regulatory.compoundingSummary}
            </p>
          ) : null}
          {peptide.legalAccessSummary ? (
            <p className="prose-measure text-[15px] leading-[1.62] text-ink-2">
              {peptide.legalAccessSummary}
            </p>
          ) : null}
          <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-paper-2 p-4 text-[14px] leading-[1.55] text-body">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-status-research-fg"
              aria-hidden="true"
            />
            <span>
              <strong className="font-medium text-ink">
                Spotting unsafe products:
              </strong>{" "}
              a price far below the ranges above is a reason for caution, not a
              bargain. We do not name providers or give buying advice. Check
              dispensing credentials and product authenticity with a licensed
              pharmacist or clinician.
            </span>
          </div>
          <p className="flex items-start gap-2 text-[13px] text-eyebrow">
            <Scale
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              Educational summary of public records, not legal advice.
            </span>
          </p>
        </div>
      </section>

      <section
        aria-labelledby="cost-more-heading"
        className="space-y-4"
      >
        <div>
          <p className="eyebrow">Keep reading</p>
          <h2 id="cost-more-heading" className="heading-section mt-2">
            More on {peptide.name}
          </h2>
        </div>
        <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <li>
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
          <li>
            <Link
              href="/tools/legal-status"
              prefetch={false}
              className="group card-interactive flex h-full items-center justify-between gap-3 p-4"
            >
              <span className="font-serif text-[19px] text-ink group-hover:text-primary">
                Legal-status tracker
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            </Link>
          </li>
        </ul>
      </section>
    </PageShell>
  );
}
