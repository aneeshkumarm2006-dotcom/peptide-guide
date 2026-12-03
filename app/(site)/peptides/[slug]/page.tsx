import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  ExternalLink,
  Info,
  Scale,
  ShieldAlert,
} from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { EvidenceLadder } from "@/components/site/evidence-ladder";
import { FaqAccordion } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { PeptideCard } from "@/components/site/peptide-card";
import {
  QuickFactsTable,
  type QuickFactRow,
} from "@/components/site/quick-facts-table";
import { ReferencesList } from "@/components/site/references-list";
import { StudyTable, type StudyRow } from "@/components/site/study-table";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { MiniReconstitutionCalculator } from "@/components/tools/mini-reconstitution-calculator";
import {
  calculateReconstitution,
  serializeReconstitutionState,
  toQueryString,
} from "@/lib/calc";
import {
  formatCheckedLabel,
  formatDisplayDate,
  getAutoLinkCatalog,
  getBlendsForPeptide,
  getComparisonsForPeptide,
  getPeptideBySlug,
  getPerVialPagesForPeptide,
  getPostsForPeptide,
  getPublishedPeptideSlugs,
} from "@/lib/data/index";
import { getAlternativesSlugs } from "@/lib/data/alternatives";
import { getResearchSummaries } from "@/lib/data/research";
import { MarkdownContent } from "@/lib/markdown/index";
import { costHref, hasCostExplainer } from "@/lib/peptides/cost";
import { researchHref } from "@/lib/research/research-helpers";
import { perVialHref } from "@/lib/peptides/per-vial";
import {
  buildPeptideCitationTargets,
  buildPeptideQuickFactDescriptors,
  buildPeptideReferences,
  buildPeptideToc,
  formatUsdRange,
  getVisibleLabelDoses,
  hasDosingSection,
  hasRelatedSection,
  hasSideEffectsSection,
  summarizeStudyDesigns,
} from "@/lib/peptides/profile-sections";
import { absoluteUrl } from "@/lib/site";
import { cn } from "@/lib/utils";

export const ensureStatic = "navigation";

interface PeptideProfilePageProps {
  params: Promise<{ slug: string }>;
}

const SIDE_EFFECT_BADGE: Readonly<
  Record<"common" | "less-common" | "serious", { label: string; className: string }>
> = {
  common: {
    label: "Common",
    className: "border-border bg-paper-2 text-ink-2",
  },
  "less-common": {
    label: "Less common",
    className:
      "border-status-research-border bg-status-research-bg text-status-research-fg",
  },
  serious: {
    label: "Serious",
    className:
      "border-status-restricted-border bg-status-restricted-bg text-status-restricted-fg",
  },
};

const INTERACTION_BADGE: Readonly<
  Record<"avoid" | "caution" | "monitor", { label: string; className: string }>
> = {
  avoid: {
    label: "Avoid",
    className:
      "border-status-restricted-border bg-status-restricted-bg text-status-restricted-fg",
  },
  caution: {
    label: "Caution",
    className:
      "border-status-research-border bg-status-research-bg text-status-research-fg",
  },
  monitor: {
    label: "Monitor",
    className:
      "border-status-compoundable-border bg-status-compoundable-bg text-status-compoundable-fg",
  },
};

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedPeptideSlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  return [{ slug: "semaglutide" }];
}

export async function generateMetadata({
  params,
}: PeptideProfilePageProps): Promise<Metadata> {
  const { slug } = await params;
  const peptide = await getPeptideBySlug(slug);
  if (!peptide) {
    return {
      title: "Peptide not found",
    };
  }

  return {
    title: `${peptide.name}: Uses, Dosing, Side Effects & Legal Status`,
    description: peptide.metaDescription?.trim() || peptide.summary,
    alternates: {
      canonical: absoluteUrl(`/peptides/${peptide.slug}`),
    },
  };
}

export default async function PeptideProfilePage({
  params,
}: PeptideProfilePageProps) {
  const { slug } = await params;
  const [peptide, autoLinks] = await Promise.all([
    getPeptideBySlug(slug),
    getAutoLinkCatalog(),
  ]);

  if (!peptide) {
    notFound();
  }

  const [comparisons, relatedPosts, blends, vialPages] = await Promise.all([
    getComparisonsForPeptide(peptide.id),
    getPostsForPeptide(peptide.id, 4),
    getBlendsForPeptide(peptide.id),
    getPerVialPagesForPeptide(peptide.slug),
  ]);

  const [alternativesSlugs, researchSummaries] = await Promise.all([
    getAlternativesSlugs(),
    getResearchSummaries(),
  ]);
  const hasAlternativesPage = alternativesSlugs.includes(peptide.slug);
  const peptideResearch = researchSummaries.filter((item) =>
    item.peptides.some((entry) => entry.slug === peptide.slug),
  );

  // Pure section computations
  const visibleLabelDoses = getVisibleLabelDoses(peptide);
  const showDosing = hasDosingSection(peptide);
  const showReconstitution = peptide.reconstitutionPreset !== null;
  const showSideEffects = hasSideEffectsSection(peptide);
  const showCost = peptide.priceRanges.length > 0;
  const showCostExplainerLink = hasCostExplainer(peptide);
  const showLegalAccess = Boolean(peptide.legalAccessSummary?.trim());
  const showRelated = hasRelatedSection(
    peptide,
    comparisons.length,
    relatedPosts.length,
    blends.length,
  );
  const showFaqs = peptide.faqs.length > 0;

  const references = buildPeptideReferences(peptide);
  const showReferences = references.length > 0;
  const citationTargets = buildPeptideCitationTargets(peptide, references);

  const toc = buildPeptideToc(peptide, {
    comparisonsCount: comparisons.length,
    postsCount: relatedPosts.length,
    blendsCount: blends.length,
    referencesCount: references.length,
  });

  // Quick facts rows
  const quickFactRows: QuickFactRow[] = buildPeptideQuickFactDescriptors(
    peptide,
  ).map((desc) => ({
    label: desc.label,
    mono: desc.mono,
    value: desc.isLegalStatus ? (
      <LegalStatusBadge status={peptide.legalStatus} size="sm" />
    ) : (
      desc.value
    ),
  }));

  // Evidence / study table rows
  const studyDesignSummary = summarizeStudyDesigns(peptide.studies);
  const studyRows: StudyRow[] = peptide.studies.map((study) => ({
    id: study.id,
    studyName: study.shortName ?? study.title,
    year: study.year,
    type: study.type,
    sampleSize: study.sampleSize,
    finding: study.finding,
    pmid: study.pmid ?? undefined,
    doi: study.doi ?? undefined,
  }));

  // Worked reconstitution example computed via pure lib/calc
  const preset = peptide.reconstitutionPreset;
  const workedRecon = preset
    ? calculateReconstitution({
        vial: { value: preset.vialMg, unit: "mg" },
        waterMl: preset.waterMl,
        dose: { value: preset.targetDoseMcg, unit: "mcg" },
        syringe: preset.syringeType,
      })
    : null;

  const fullCalculatorHref = preset
    ? `/tools/reconstitution-calculator?${toQueryString({
        peptide: peptide.slug,
        ...serializeReconstitutionState({
          vial: preset.vialMg,
          vialUnit: "mg",
          water: preset.waterMl,
          dose: preset.targetDoseMcg,
          doseUnit: "mcg",
          syringe: preset.syringeType,
        }),
      })}`
    : "/tools/reconstitution-calculator";

  const regulatory = peptide.regulatoryEntry;
  const regCheckedLabel = formatCheckedLabel(regulatory?.checkedDate);
  const priceCheckedLabel = formatCheckedLabel(peptide.priceCheckedDate);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Peptides", href: "/peptides" },
        { label: peptide.name },
      ]}
      eyebrow={peptide.category}
      title={`${peptide.name}: Uses, Dosing, Side Effects & Legal Status`}
      subtitle={peptide.summary}
      headerMeta={
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2">
              {peptide.category}
            </span>
            <EvidenceGradeBadge grade={peptide.evidenceGrade} showLabel />
            <LegalStatusBadge status={peptide.legalStatus} />
            {!peptide.isPeptide ? (
              <span
                data-testid="not-a-peptide-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-ink-2/30 bg-ink-2 px-3 py-1 font-mono text-[12px] font-medium text-white"
              >
                <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Not a peptide
              </span>
            ) : null}
          </div>

          {peptide.aliases.length > 0 ? (
            <p className="font-mono text-[12.5px] text-eyebrow">
              Also known as:{" "}
              <span className="text-ink-2">{peptide.aliases.join(" · ")}</span>
            </p>
          ) : null}
        </div>
      }
      variant="health"
      reviewer={peptide.reviewer}
      author={peptide.author}
      lastReviewed={formatDisplayDate(peptide.lastReviewed) ?? undefined}
      lastUpdated={formatDisplayDate(peptide.updatedAt) ?? undefined}
      toc={toc}
      currentPath={`/peptides/${peptide.slug}`}
    >
      {/* 3. QUICK FACTS TABLE */}
      <div id="quick-facts" className="scroll-mt-24">
        <QuickFactsTable
          title={`${peptide.name} quick facts`}
          subtitle={
            !peptide.isPeptide
              ? "Non-peptide compound catalogued for clinical comparison."
              : undefined
          }
          legalStatus={peptide.legalStatus}
          rows={quickFactRows}
        />
      </div>

      {/* 4. KEY TAKEAWAYS (hidden when empty) */}
      {peptide.keyTakeaways.length > 0 ? (
        <div id="key-takeaways" className="scroll-mt-24">
          <KeyTakeaways
            title={`${peptide.name} at a glance`}
            items={peptide.keyTakeaways}
          />
        </div>
      ) : null}

      {/* 5. WHAT IT IS AND HOW IT WORKS */}
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="scroll-mt-24 space-y-5"
      >
        <div>
          <p className="eyebrow">Mechanism &amp; overview</p>
          <h2 id="how-it-works-heading" className="heading-section mt-2">
            What {peptide.name} is and how it works
          </h2>
        </div>

        {!peptide.isPeptide ? (
          <KeyTakeaways
            variant="note"
            eyebrow="Chemical classification"
            title={`${peptide.name} is not a peptide`}
          >
            <p>
              {peptide.chemicalClass
                ? `${peptide.name} is classified as a ${peptide.chemicalClass.toLowerCase()}, not an amino-acid peptide chain.`
                : `${peptide.name} is a non-peptide compound rather than a chain of amino acids.`}{" "}
              It is included in this reference because readers frequently
              compare it with {peptide.category.toLowerCase()} peptides.
            </p>
          </KeyTakeaways>
        ) : null}

        <div className="card-surface p-5 sm:p-6 space-y-4">
          <p className="eyebrow text-primary">How it acts</p>
          <p className="prose-measure text-[16px] leading-[1.68] text-ink-2">
            {peptide.mechanism}
          </p>
        </div>

        <div className="card-surface p-5 sm:p-7">
          <MarkdownContent
            source={peptide.body}
            autoLinks={autoLinks}
            currentEntity={{ type: "peptide", slug: peptide.slug }}
            citations={citationTargets}
            suppressCalculatorEmbed={showReconstitution}
            demoteHeadings
          />
        </div>
      </section>

      {/* 6. WHAT THE EVIDENCE SAYS */}
      <section
        id="evidence"
        aria-labelledby="evidence-heading"
        className="scroll-mt-24 space-y-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Clinical evidence</p>
            <h2 id="evidence-heading" className="heading-section mt-2">
              What the evidence says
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

        <div className="card-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <EvidenceGradeBadge grade={peptide.evidenceGrade} showLabel />
            {peptide.studies.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] text-eyebrow tabular-nums">
                {studyDesignSummary.rctCount > 0 ? (
                  <span className="rounded-md border border-border-subtle bg-paper-2 px-2.5 py-1">
                    {studyDesignSummary.rctCount}{" "}
                    {studyDesignSummary.rctCount === 1
                      ? "human RCT"
                      : "human RCTs"}
                  </span>
                ) : null}
                {studyDesignSummary.observationalCount > 0 ? (
                  <span className="rounded-md border border-border-subtle bg-paper-2 px-2.5 py-1">
                    {studyDesignSummary.observationalCount} observational
                  </span>
                ) : null}
                {studyDesignSummary.animalCount > 0 ? (
                  <span className="rounded-md border border-border-subtle bg-paper-2 px-2.5 py-1">
                    {studyDesignSummary.animalCount} animal
                  </span>
                ) : null}
                {studyDesignSummary.inVitroCount > 0 ? (
                  <span className="rounded-md border border-border-subtle bg-paper-2 px-2.5 py-1">
                    {studyDesignSummary.inVitroCount} in vitro
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <EvidenceLadder
            activeGrade={peptide.evidenceGrade}
            note={peptide.evidenceSummary}
          />
        </div>

        {studyRows.length > 0 ? (
          <div className="space-y-3">
            <h3 className="heading-sub">Key published studies</h3>
            <StudyTable
              studies={studyRows}
              caption={`Key published studies for ${peptide.name}`}
            />
          </div>
        ) : null}
      </section>

      {/* 7. DOSING (PRD §9: label doses strictly separated from cited study doses; hidden when empty) */}
      {showDosing ? (
        <section
          id="dosing"
          aria-labelledby="dosing-heading"
          className="scroll-mt-24 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Maths, not prescriptions</p>
              <h2 id="dosing-heading" className="heading-section mt-2">
                Dosing reference
              </h2>
            </div>

            {showReconstitution ? (
              <Link
                href={fullCalculatorHref}
                className="btn btn-light btn-sm shrink-0"
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                Open pre-filled calculator
              </Link>
            ) : null}
          </div>

          {/* Label doses — APPROVED DRUGS ONLY (PRD §9) */}
          {visibleLabelDoses.length > 0 ? (
            <div className="space-y-3" data-testid="label-doses-section">
              <div>
                <h3 className="heading-sub">
                  Prescribing label doses (approved medicine)
                </h3>
                <p className="mt-1 text-[14.5px] text-body prose-measure">
                  Summarised from official prescribing information for approved
                  indications. Your prescriber sets any individual schedule.
                </p>
              </div>

              <div
                tabIndex={0}
                className="w-full overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <table className="w-full border-collapse text-left text-[14.5px] leading-[1.5]">
                  <thead className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                    <tr>
                      <th className="px-4 py-3 font-medium">Indication</th>
                      <th className="px-4 py-3 font-medium">Label dose</th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Schedule
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Route
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Primary source
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {visibleLabelDoses.map((item, idx) => (
                      <tr key={`${item.indication}-${idx}`}>
                        <td className="px-4 py-3.5 font-medium text-ink align-top min-w-[140px]">
                          {item.indication}
                        </td>
                        <td className="px-4 py-3.5 text-ink-2 align-top min-w-[160px]">
                          {item.dose}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-body align-top">
                          {item.schedule}
                        </td>
                        <td className="px-4 py-3.5 text-body align-top min-w-[110px]">
                          {item.route}
                        </td>
                        <td className="px-4 py-3.5 align-top min-w-[140px]">
                          {item.sourceUrl ? (
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                            >
                              <span>{item.citation}</span>
                              <ExternalLink
                                className="h-3 w-3 shrink-0 self-center"
                                aria-hidden="true"
                              />
                            </a>
                          ) : (
                            <span className="text-eyebrow">{item.citation}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* Reported study doses — ALWAYS explicitly labelled as study doses */}
          {peptide.studyDoseRanges.length > 0 ? (
            <div className="space-y-3" data-testid="study-doses-section">
              <div>
                <h3 className="heading-sub">Reported study doses</h3>
                <p className="mt-1 text-[14.5px] text-body prose-measure">
                  Doses reported in published studies, shown for scientific
                  reference only. These are not prescribing instructions or
                  personal recommendations.
                </p>
              </div>

              <div
                tabIndex={0}
                className="w-full overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <table className="w-full border-collapse text-left text-[14.5px] leading-[1.5]">
                  <thead className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                    <tr>
                      <th className="px-4 py-3 font-medium">Study context</th>
                      <th className="px-4 py-3 font-medium">Reported dose</th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Frequency
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Route
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Citation
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {peptide.studyDoseRanges.map((item, idx) => (
                      <tr key={`${item.context}-${idx}`}>
                        <td className="px-4 py-3.5 font-medium text-ink align-top min-w-[150px]">
                          {item.context}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[13.5px] text-ink-2 align-top min-w-[135px]">
                          {item.doseRange}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-body align-top">
                          {item.frequency}
                        </td>
                        <td className="px-4 py-3.5 text-body align-top min-w-[110px]">
                          {item.route}
                        </td>
                        <td className="px-4 py-3.5 align-top min-w-[140px]">
                          {item.pmid ? (
                            <a
                              href={`https://pubmed.ncbi.nlm.nih.gov/${item.pmid}/`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                            >
                              <span>{item.citation}</span>
                              <ExternalLink
                                className="h-3 w-3 shrink-0 self-center"
                                aria-hidden="true"
                              />
                            </a>
                          ) : item.doi ? (
                            <a
                              href={`https://doi.org/${item.doi}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                            >
                              <span>{item.citation}</span>
                              <ExternalLink
                                className="h-3 w-3 shrink-0 self-center"
                                aria-hidden="true"
                              />
                            </a>
                          ) : (
                            <span className="text-eyebrow">{item.citation}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <KeyTakeaways
            variant="note"
            eyebrow="Maths, not prescriptions"
            title="Reference figures only"
          >
            <p>
              {peptide.legalStatus === "approved"
                ? "Prescribing label schedules are managed by a licensed clinician and adjusted to patient tolerance. Study figures describe trial protocols, not personal plans."
                : "Reported study doses reflect published experimental protocols, not approved clinical dosing or a recommendation for self-administration."}
            </p>
          </KeyTakeaways>
        </section>
      ) : null}

      {/* 8. RECONSTITUTION REFERENCE (worked example + MiniReconstitutionCalculator + storage; hidden when preset is null) */}
      {showReconstitution && preset && workedRecon ? (
        <section
          id="reconstitution"
          aria-labelledby="reconstitution-heading"
          className="scroll-mt-24 space-y-5"
        >
          <div>
            <p className="eyebrow">Concentration arithmetic</p>
            <h2 id="reconstitution-heading" className="heading-section mt-2">
              Reconstitution reference
            </h2>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-4">
            <p className="eyebrow text-primary">Worked arithmetic example</p>
            <p className="prose-measure text-[15.5px] leading-[1.65] text-ink-2">
              Mixing a{" "}
              <span className="font-mono font-medium text-ink">
                {formatCalcNumber(preset.vialMg, 2)} mg
              </span>{" "}
              vial (
              <span className="font-mono text-ink">
                {formatCalcNumber(preset.vialMg * 1000, 0)} mcg
              </span>
              ) with{" "}
              <span className="font-mono font-medium text-ink">
                {formatCalcNumber(preset.waterMl, 2)} mL
              </span>{" "}
              of diluent produces a concentration of{" "}
              <span className="font-mono font-medium text-ink">
                {formatCalcNumber(workedRecon.concentration.mgPerMl, 2)} mg/mL
              </span>{" "}
              (
              <span className="font-mono font-medium text-ink">
                {formatCalcNumber(workedRecon.concentration.mcgPerUnit, 2)}{" "}
                mcg per unit
              </span>
              ). On a{" "}
              <span className="font-mono text-ink">{preset.syringeType}</span>{" "}
              syringe, a sample{" "}
              <span className="font-mono font-medium text-ink">
                {formatCalcNumber(preset.targetDoseMcg, 2)} mcg
              </span>{" "}
              amount equals{" "}
              <span className="font-mono font-semibold text-primary">
                {formatCalcNumber(workedRecon.unitsToDraw, 2)}{" "}
                {workedRecon.unitsToDraw === 1 ? "unit" : "units"}
              </span>{" "}
              ({formatCalcNumber(workedRecon.mlToDraw, 4)} mL), yielding{" "}
              <span className="font-mono font-medium text-ink">
                {formatCalcNumber(workedRecon.dosesPerVial, 0)}
              </span>{" "}
              whole doses per vial.
            </p>
            {preset.notes ? (
              <p className="text-[13.5px] leading-[1.55] text-eyebrow">
                {preset.notes}
              </p>
            ) : null}
          </div>

          <MiniReconstitutionCalculator
            peptide={peptide.slug}
            peptideName={peptide.name}
            vial={preset.vialMg}
            water={preset.waterMl}
            dose={preset.targetDoseMcg}
            doseUnit="mcg"
            syringe={preset.syringeType}
            note={preset.notes}
            className="my-0"
          />

          {vialPages.length > 0 ? (
            <div
              data-testid="per-vial-links"
              className="card-surface space-y-3 p-5 sm:p-6"
            >
              <h3 className="font-sans text-[16px] font-semibold text-ink">
                Maths for specific vial sizes
              </h3>
              <ul className="flex flex-wrap gap-2.5">
                {vialPages.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={perVialHref(item.peptideSlug, item.vialMg)}
                      prefetch={false}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 font-mono text-[13.5px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary"
                    >
                      <span>{formatCalcNumber(item.vialMg, 3)} mg vial</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="card-surface p-5 sm:p-6">
            <h3 className="font-sans text-[16px] font-semibold text-ink">
              Storage before and after mixing
            </h3>
            <dl className="mt-3.5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border-subtle bg-paper-2 p-4">
                <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                  Dry / unopened
                </dt>
                <dd className="mt-1.5 text-[14.5px] leading-[1.55] text-ink-2">
                  {peptide.storageDry}
                </dd>
              </div>
              <div className="rounded-xl border border-border-subtle bg-paper-2 p-4">
                <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                  After mixing / in use
                </dt>
                <dd className="mt-1.5 text-[14.5px] leading-[1.55] text-ink-2">
                  {peptide.storageMixed}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      ) : null}

      {/* 9. SIDE EFFECTS AND WHO SHOULD NOT USE IT (hidden if all 3 empty) */}
      {showSideEffects ? (
        <section
          id="side-effects"
          aria-labelledby="side-effects-heading"
          className="scroll-mt-24 space-y-6"
        >
          <div>
            <p className="eyebrow">Safety profile</p>
            <h2 id="side-effects-heading" className="heading-section mt-2">
              Side effects and who should not use it
            </h2>
          </div>

          {peptide.sideEffects.length > 0 ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Reported side effects</h3>
              <div className="card-surface divide-y divide-border-subtle">
                {peptide.sideEffects.map((item, idx) => {
                  const tone = item.severity
                    ? SIDE_EFFECT_BADGE[item.severity]
                    : null;
                  return (
                    <div
                      key={`${item.name}-${idx}`}
                      className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:p-5"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-[15.5px] text-ink">
                            {item.name}
                          </p>
                          {tone ? (
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium",
                                tone.className,
                              )}
                            >
                              {tone.label}
                            </span>
                          ) : null}
                        </div>
                        {item.notes ? (
                          <p className="text-[14.5px] leading-[1.55] text-body prose-measure">
                            {item.notes}
                          </p>
                        ) : null}
                      </div>

                      {item.frequency ? (
                        <span className="shrink-0 font-mono text-[12.5px] text-eyebrow sm:text-right">
                          {item.frequency}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {peptide.contraindications.length > 0 ? (
            <div className="card-surface p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className="h-4.5 w-4.5 shrink-0 text-status-restricted-fg"
                  aria-hidden="true"
                />
                <h3 className="font-sans text-[17px] font-semibold text-ink">
                  Who should not use it (contraindications &amp; exclusions)
                </h3>
              </div>
              <ul className="space-y-2 text-[15px] leading-[1.58] text-ink-2">
                {peptide.contraindications.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-status-restricted-fg"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {peptide.interactions.length > 0 ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Known interactions</h3>
              <div className="card-surface divide-y divide-border-subtle">
                {peptide.interactions.map((item, idx) => {
                  const tone = INTERACTION_BADGE[item.severity];
                  return (
                    <div
                      key={`${item.substance}-${idx}`}
                      className="p-4 sm:p-5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-[15.5px] text-ink">
                          {item.substance}
                        </p>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium",
                            tone.className,
                          )}
                        >
                          {tone.label}
                        </span>
                      </div>
                      <p className="text-[14.5px] leading-[1.55] text-body prose-measure">
                        {item.mechanism}
                      </p>
                      {item.citation ? (
                        <p className="font-mono text-[12px] text-eyebrow">
                          Source: {item.citation}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* 10. LEGAL STATUS (checked date + tracker change-log link) */}
      <section
        id="legal-status"
        aria-labelledby="legal-status-heading"
        className="scroll-mt-24 space-y-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Know the rules</p>
            <h2 id="legal-status-heading" className="heading-section mt-2">
              Legal status
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LegalStatusBadge status={peptide.legalStatus} />
            {regCheckedLabel ? (
              <span
                data-testid="legal-status-checked"
                className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow"
              >
                {regCheckedLabel}
              </span>
            ) : null}
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <dl className="divide-y divide-border-subtle">
            {regulatory?.fdaStatus ? (
              <div className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4 sm:px-6">
                <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                  Regulatory summary
                </dt>
                <dd className="text-[14.5px] leading-[1.55] text-ink">
                  {regulatory.fdaStatus}
                </dd>
              </div>
            ) : null}

            {regulatory && regulatory.approvedBrands.length > 0 ? (
              <div className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4 sm:px-6">
                <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                  Approved brand names
                </dt>
                <dd className="text-[14.5px] leading-[1.55] text-ink">
                  {regulatory.approvedBrands.join(", ")}
                </dd>
              </div>
            ) : null}

            {regulatory?.compounding503A ? (
              <div className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4 sm:px-6">
                <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                  Compounding (503A)
                </dt>
                <dd className="text-[14.5px] leading-[1.55] text-body">
                  {regulatory.compounding503A}
                </dd>
              </div>
            ) : null}

            {regulatory?.compounding503B ? (
              <div className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4 sm:px-6">
                <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                  Compounding (503B)
                </dt>
                <dd className="text-[14.5px] leading-[1.55] text-body">
                  {regulatory.compounding503B}
                </dd>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4 sm:px-6">
              <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                Prescription required
              </dt>
              <dd className="text-[14.5px] leading-[1.55] text-ink">
                {(regulatory?.rxRequired ?? peptide.rxRequired) ? "Yes" : "No"}
              </dd>
            </div>

            <div className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4 sm:px-6">
              <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                WADA anti-doping
              </dt>
              <dd className="text-[14.5px] leading-[1.55] text-ink">
                {regulatory?.wadaStatus ?? peptide.wadaStatus}
              </dd>
            </div>

            {regulatory?.sourceUrl ? (
              <div className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4 sm:px-6">
                <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-eyebrow">
                  Primary source
                </dt>
                <dd className="text-[14.5px] leading-[1.55]">
                  <a
                    href={regulatory.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                  >
                    <span>
                      {regulatory.sourceTitle ?? "View primary regulatory notice"}
                    </span>
                    <ExternalLink
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>

        {/* Status change log preview + link to full tracker change log */}
        {regulatory && regulatory.changeLog.length > 0 ? (
          <div className="card-surface p-5 sm:p-6 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-sans text-[16px] font-semibold text-ink">
                Recent status updates
              </h3>
              <Link
                href="/tools/legal-status#changelog-heading"
                className="inline-flex items-center gap-1 text-[13.5px] font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
              >
                <span>Full change log on tracker</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <ul className="divide-y divide-border-subtle">
              {regulatory.changeLog.slice(0, 3).map((change, idx) => (
                <li
                  key={`${change.date}-${change.field}-${idx}`}
                  className="py-3 first:pt-0 last:pb-0 space-y-1 text-[14px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <time
                      dateTime={change.date.slice(0, 10)}
                      className="font-mono text-[12px] font-medium text-ink tabular-nums"
                    >
                      {formatDisplayDate(change.date) ??
                        change.date.slice(0, 10)}
                    </time>
                    <a
                      href={change.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-primary hover:underline underline-offset-3"
                    >
                      Source
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="text-ink-2">
                    <span className="text-eyebrow">{change.from}</span>
                    <span className="mx-1.5 font-mono text-primary" aria-hidden="true">
                      →
                    </span>
                    <span className="font-medium text-ink">{change.to}</span>
                  </p>
                  {change.summary ? (
                    <p className="text-body">{change.summary}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div>
            <Link
              href="/tools/legal-status#changelog-heading"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
            >
              <span>View the legal-status tracker and change log</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}

        <p className="flex items-start gap-2 text-[13px] text-eyebrow">
          <Scale
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span>
            Educational summary of primary records, not legal advice. Confirm
            current rules with a licensed pharmacist, clinician, or qualified
            legal adviser.
          </span>
        </p>
      </section>

      {/* 11. COST CONTEXT (hidden when priceRanges is empty; zero sellers) */}
      {showCost ? (
        <section
          id="cost"
          aria-labelledby="cost-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Neutral cost context</p>
              <h2 id="cost-heading" className="heading-section mt-2">
                Typical cost ranges
              </h2>
            </div>
            {priceCheckedLabel ? (
              <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
                {priceCheckedLabel}
              </span>
            ) : null}
          </div>

          <div
            tabIndex={0}
            className="w-full overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <table className="w-full border-collapse text-left text-[14.5px] leading-[1.5]">
              <thead className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                <tr>
                  <th className="px-4 py-3 font-medium">Channel</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">
                    Typical range
                  </th>
                  <th className="px-4 py-3 font-medium">Context</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {peptide.priceRanges.map((range, idx) => (
                  <tr key={`${range.channel}-${idx}`}>
                    <td className="px-4 py-3.5 font-medium text-ink align-top">
                      {range.channel}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[13.5px] font-medium text-ink-2 whitespace-nowrap align-top tabular-nums">
                      {formatUsdRange(range.lowUsd, range.highUsd)} {range.unit}
                    </td>
                    <td className="px-4 py-3.5 text-body align-top">
                      {range.notes ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[13.5px] leading-[1.55] text-eyebrow">
            Typical market ranges shown for reference only. My Peptide Guide
            sells nothing, lists no sellers, clinics, or pharmacies, and carries
            no affiliate links.
          </p>

          {showCostExplainerLink ? (
            <Link
              href={costHref(peptide.slug)}
              data-testid="cost-explainer-link"
              prefetch={false}
              className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
            >
              <span>Read the {peptide.name} cost explainer</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
        </section>
      ) : null}

      {/* 12. HOW PEOPLE GET IT LEGALLY (hidden when empty; zero named providers) */}
      {showLegalAccess ? (
        <section
          id="legal-access"
          aria-labelledby="legal-access-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">General regulatory access</p>
            <h2 id="legal-access-heading" className="heading-section mt-2">
              How people get it legally
            </h2>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-4">
            <p className="prose-measure text-[15.5px] leading-[1.65] text-ink-2">
              {peptide.legalAccessSummary}
            </p>
            <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-paper-2 p-4 text-[14px] leading-[1.55] text-body">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-status-research-fg"
                aria-hidden="true"
              />
              <span>
                <strong className="font-medium text-ink">
                  Spotting unsafe products:
                </strong>{" "}
                We do not name providers or give buying advice. Always verify
                dispensing credentials and product authenticity with a licensed
                pharmacist or clinician.
              </span>
            </div>
          </div>
        </section>
      ) : null}

      {/* 12b. GO DEEPER: trial write-ups and alternatives (hidden when neither exists) */}
      {hasAlternativesPage || peptideResearch.length > 0 ? (
        <section
          id="go-deeper"
          aria-labelledby="go-deeper-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Go deeper</p>
            <h2 id="go-deeper-heading" className="heading-section mt-2">
              Trial summaries and alternatives
            </h2>
          </div>
          <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {peptideResearch.map((item) => (
              <li key={item.slug}>
                <Link
                  href={researchHref(item.slug)}
                  data-testid="research-summary-link"
                  prefetch={false}
                  className="group card-interactive flex h-full items-center justify-between gap-3 p-4"
                >
                  <span className="font-serif text-[19px] text-ink group-hover:text-primary">
                    {item.shortName ?? item.headline}: plain-English summary
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {hasAlternativesPage ? (
              <li>
                <Link
                  href={`/peptides/${peptide.slug}/alternatives`}
                  data-testid="alternatives-link"
                  prefetch={false}
                  className="group card-interactive flex h-full items-center justify-between gap-3 p-4"
                >
                  <span className="font-serif text-[19px] text-ink group-hover:text-primary">
                    Alternatives to {peptide.name}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}

      {/* 13. COMPARE WITH / RELATED PEPTIDES / GOAL HUBS (hidden when all 3 empty) */}
      {showRelated ? (
        <section
          id="related"
          aria-labelledby="related-heading"
          className="scroll-mt-24 space-y-6"
        >
          <div>
            <p className="eyebrow">Continue reading</p>
            <h2 id="related-heading" className="heading-section mt-2">
              Compare and related
            </h2>
          </div>

          {comparisons.length > 0 ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Compare with</h3>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {comparisons.map((item) => (
                  <Link
                    key={item.id}
                    href={`/compare/${item.slug}`}
                    prefetch={false}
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

          {blends.length > 0 ? (
            <div className="space-y-3" data-testid="blend-links">
              <h3 className="heading-sub">Blends that contain {peptide.name}</h3>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {blends.map((item) => (
                  <Link
                    key={item.id}
                    href={`/peptides/blends/${item.slug}`}
                    prefetch={false}
                    className="group card-interactive flex flex-col justify-between p-4 sm:p-5"
                  >
                    <div>
                      <p className="font-serif text-[20px] text-ink transition-colors group-hover:text-primary">
                        {item.name}
                      </p>
                      <p className="mt-1.5 text-[14px] leading-[1.5] text-body">
                        {item.summary}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                      Read blend profile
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

          {peptide.relatedPeptides.length > 0 ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Related compounds</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {peptide.relatedPeptides.map((related) => (
                  <PeptideCard
                    key={related.id}
                    name={related.name}
                    slug={related.slug}
                    category={related.category}
                    summary={related.summary}
                    legalStatus={related.legalStatus}
                    evidenceGrade={related.evidenceGrade}
                    isPeptide={related.isPeptide}
                    route={related.routes[0]}
                    halfLife={related.halfLife}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {peptide.goals.length > 0 ? (
            <div className="space-y-3">
              <h3 className="heading-sub">Categories</h3>
              <div className="flex flex-wrap gap-2.5">
                {peptide.goals.map((goal) => (
                  <Link
                    key={goal.id}
                    href={`/categories/${goal.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-[14.5px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary"
                  >
                    <span>{goal.name}</span>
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
        </section>
      ) : null}

      {/* 14a. FAQ (hidden when empty) */}
      {showFaqs ? (
        <section
          id="faq"
          aria-labelledby="profile-faq-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Common questions</p>
            <h2 id="profile-faq-heading" className="heading-section mt-2">
              {peptide.name} FAQ
            </h2>
          </div>

          <div className="card-surface px-5 py-2 sm:px-6">
            <FaqAccordion items={peptide.faqs} />
          </div>
        </section>
      ) : null}

      {/* 14b. REFERENCES (hidden when empty) */}
      {showReferences ? (
        <div id="references" className="scroll-mt-24">
          <ReferencesList references={references} />
        </div>
      ) : null}
    </PageShell>
  );
}
