import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Scale } from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { FaqAccordion } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { StudyTable, type StudyRow } from "@/components/site/study-table";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { CalculatorSkeleton } from "@/components/tools/calculator-skeleton";
import { NuqsProvider } from "@/components/tools/nuqs-provider";
import { ReconstitutionCalculator } from "@/components/tools/reconstitution-calculator";
import {
  MAX_BLEND_PEPTIDES,
  MIN_BLEND_PEPTIDES,
  calculateBlend,
} from "@/lib/calc";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  getBlendBySlug,
  getPublishedBlendSlugs,
  getPublishedBlends,
} from "@/lib/data/index";
import { MarkdownContent } from "@/lib/markdown/index";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface BlendPageProps {
  params: Promise<{ slug: string }>;
}

/** Example water and anchor dose the blend calculator opens with. Arithmetic only. */
const EXAMPLE_WATER_ML = 2;
const EXAMPLE_ANCHOR_DOSE_MCG = 250;

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedBlendSlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  // No blend is published yet: this placeholder renders as a 404.
  return [{ slug: "bpc-157-tb-500" }];
}

export async function generateMetadata({
  params,
}: BlendPageProps): Promise<Metadata> {
  const { slug } = await params;
  const blend = await getBlendBySlug(slug);
  if (!blend) {
    return { title: "Blend not found" };
  }
  return {
    title: `${blend.name}: what is in the blend and the reconstitution maths`,
    description: blend.metaDescription?.trim() || blend.summary,
    alternates: {
      canonical: absoluteUrl(`/peptides/blends/${blend.slug}`),
    },
  };
}

export default async function BlendProfilePage({ params }: BlendPageProps) {
  const { slug } = await params;
  const [blend, autoLinks, allBlends] = await Promise.all([
    getBlendBySlug(slug),
    getAutoLinkCatalog(),
    getPublishedBlends(),
  ]);

  // A blend is shown only when every ingredient's page is published.
  if (
    !blend ||
    blend.hiddenComponentCount > 0 ||
    blend.components.length < MIN_BLEND_PEPTIDES ||
    blend.components.length > MAX_BLEND_PEPTIDES
  ) {
    notFound();
  }

  const otherBlends = allBlends.filter((item) => item.slug !== blend.slug);

  const totalMg = blend.components.reduce((sum, item) => sum + item.mg, 0);
  const firstMg = blend.components[0]?.mg ?? 0;
  const anchorDoseMcg = Math.min(
    EXAMPLE_ANCHOR_DOSE_MCG,
    Math.max(1, Math.floor(firstMg * 250)),
  );

  // Blend maths, computed through lib/calc blend mode.
  const worked = calculateBlend({
    peptides: blend.components.map((item) => ({
      label: item.peptide.name,
      vialMg: item.mg,
    })),
    waterMl: EXAMPLE_WATER_ML,
    anchorIndex: 0,
    dose: { value: anchorDoseMcg, unit: "mcg" },
    syringe: "U-100",
  });

  const studyRows: StudyRow[] = blend.studies.map((study) => ({
    id: study.id,
    studyName: study.shortName ?? study.title,
    year: study.year,
    type: study.type,
    sampleSize: study.sampleSize,
    finding: study.finding,
    pmid: study.pmid ?? undefined,
    doi: study.doi ?? undefined,
  }));
  const hasCombinationEvidence =
    Boolean(blend.combinationEvidence?.trim()) || studyRows.length > 0;

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Peptides", href: "/peptides" },
        { label: blend.name },
      ]}
      eyebrow="Blend profile"
      title={`${blend.name}: what is in the blend and the reconstitution maths`}
      subtitle={blend.summary}
      headerMeta={
        <p className="font-mono text-[12.5px] text-eyebrow">
          {blend.components.map((item) => item.peptide.name).join(" + ")}
        </p>
      }
      variant="health"
      reviewer={blend.reviewer}
      author={blend.author}
      lastReviewed={formatDisplayDate(blend.lastReviewed) ?? undefined}
      lastUpdated={formatDisplayDate(blend.updatedAt) ?? undefined}
      currentPath={`/peptides/blends/${blend.slug}`}
    >
      <section
        id="components"
        aria-labelledby="blend-components-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div>
          <p className="eyebrow">Ingredients</p>
          <h2 id="blend-components-heading" className="heading-section mt-2">
            What is in the vial
          </h2>
        </div>

        <div className="card-surface overflow-x-auto">
          <table
            data-testid="blend-components"
            className="w-full border-collapse text-left text-[14.5px] leading-[1.5]"
          >
            <caption className="sr-only">
              Ingredients of {blend.name}: amount per vial, legal status and
              evidence grade for each
            </caption>
            <thead className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Ingredient
                </th>
                <th scope="col" className="px-4 py-3 font-medium whitespace-nowrap">
                  Per vial
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Legal status
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Evidence on its own
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {blend.components.map((item) => (
                <tr key={item.peptide.id}>
                  <th scope="row" className="px-4 py-3.5 text-left align-top">
                    <Link
                      href={`/peptides/${item.peptide.slug}`}
                      prefetch={false}
                      className="font-medium text-ink hover:text-primary hover:underline underline-offset-3"
                    >
                      {item.peptide.name}
                    </Link>
                  </th>
                  <td className="px-4 py-3.5 align-top font-mono text-[13.5px] text-ink-2 whitespace-nowrap tabular-nums">
                    {formatCalcNumber(item.mg, 3)} mg
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <LegalStatusBadge status={item.peptide.legalStatus} size="sm" />
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <EvidenceGradeBadge grade={item.peptide.evidenceGrade} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-paper-2">
                <th scope="row" className="px-4 py-3 text-left font-medium text-ink">
                  Total
                </th>
                <td
                  colSpan={3}
                  className="px-4 py-3 font-mono text-[13.5px] text-ink-2 tabular-nums"
                >
                  {formatCalcNumber(totalMg, 3)} mg
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {blend.commonVialSizes.length > 0 ? (
          <p className="text-[14px] leading-[1.55] text-body">
            Vial layouts listed for this blend:{" "}
            <span className="font-mono text-ink-2">
              {blend.commonVialSizes.join("; ")}
            </span>
            .
          </p>
        ) : null}

        <p className="flex items-start gap-2 text-[13.5px] leading-[1.55] text-eyebrow">
          <Scale
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span>
            Each status above belongs to that ingredient on its own. This page
            does not assign a status to the mixture. See the{" "}
            <Link
              href="/tools/legal-status"
              prefetch={false}
              className="font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
            >
              legal-status tracker
            </Link>{" "}
            for the dated record of each.
          </span>
        </p>
      </section>

      <section
        id="evidence"
        aria-labelledby="blend-evidence-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div>
          <p className="eyebrow">Clinical evidence</p>
          <h2 id="blend-evidence-heading" className="heading-section mt-2">
            Evidence for the combination
          </h2>
        </div>

        {hasCombinationEvidence ? (
          <div className="space-y-4">
            {blend.combinationEvidence?.trim() ? (
              <div className="card-surface p-5 sm:p-6">
                <p className="prose-measure text-[15.5px] leading-[1.65] text-ink-2">
                  {blend.combinationEvidence}
                </p>
              </div>
            ) : null}
            {studyRows.length > 0 ? (
              <StudyTable
                studies={studyRows}
                caption={`Studies of ${blend.name} as a combination`}
              />
            ) : null}
          </div>
        ) : (
          <div
            data-testid="blend-no-evidence"
            className="card-surface space-y-2 p-5 sm:p-6"
          >
            <p className="prose-measure text-[15.5px] leading-[1.65] text-ink-2">
              No study we have found tested this combination. The evidence
              grades in the table above describe each ingredient on its own,
              and they do not carry over to the mix.
            </p>
            <p className="text-[13.5px] leading-[1.55] text-eyebrow">
              How we grade evidence is on the{" "}
              <Link
                href="/methodology"
                prefetch={false}
                className="font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
              >
                methodology page
              </Link>
              .
            </p>
          </div>
        )}
      </section>

      <section
        id="maths"
        aria-labelledby="blend-maths-heading"
        className="scroll-mt-24 space-y-5"
      >
        <div>
          <p className="eyebrow">Maths, not prescriptions</p>
          <h2 id="blend-maths-heading" className="heading-section mt-2">
            Reconstitution maths for this blend
          </h2>
          <p className="sub mt-2 prose-measure">
            In a mixed vial every ingredient shares the same water, so one draw
            carries all of them in the ratio printed on the vial. Pick which
            ingredient sets the dose, and the calculator works out the rest.
          </p>
        </div>

        <Suspense
          fallback={<CalculatorSkeleton label="reconstitution calculator" />}
        >
          <NuqsProvider>
            <ReconstitutionCalculator
              presets={[]}
              initial={{
                blend: {
                  rows: blend.components.map((item) => ({
                    label: item.peptide.name,
                    vialMg: item.mg,
                  })),
                  waterMl: EXAMPLE_WATER_ML,
                  anchorDoseMcg,
                  syringeType: "U-100",
                },
              }}
            />
          </NuqsProvider>
        </Suspense>

        <div className="card-surface space-y-3 p-5 sm:p-6">
          <p className="eyebrow text-primary">Worked example</p>
          <p className="prose-measure text-[15.5px] leading-[1.65] text-ink-2">
            Mix the vial with{" "}
            <span className="font-mono font-medium text-ink">
              {formatCalcNumber(EXAMPLE_WATER_ML, 3)} mL
            </span>{" "}
            of water and let{" "}
            {worked.components[0]?.label ?? "the first ingredient"} set the
            amount at{" "}
            <span className="font-mono font-medium text-ink">
              {formatCalcNumber(worked.anchorDoseMcg, 3)} mcg
            </span>
            . That reads{" "}
            <strong className="font-mono font-medium text-ink">
              {formatCalcNumber(worked.unitsToDraw, 2)} units
            </strong>{" "}
            ({formatCalcNumber(worked.mlToDraw, 4)} mL) on a {worked.syringe}{" "}
            syringe, and the same draw carries these amounts:
          </p>
          <div className="overflow-x-auto">
            <table
              data-testid="blend-worked"
              className="w-full border-collapse text-left text-[14px]"
            >
              <thead>
                <tr className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Ingredient
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Strength
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Delivered per draw
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {worked.components.map((component) => (
                  <tr key={component.index}>
                    <th
                      scope="row"
                      className="px-3 py-2.5 text-left font-medium text-ink"
                    >
                      {component.label}
                      {component.isAnchor ? (
                        <span className="ml-2 font-mono text-[11px] font-normal text-eyebrow">
                          sets the dose
                        </span>
                      ) : null}
                    </th>
                    <td className="px-3 py-2.5 font-mono text-ink-2 tabular-nums">
                      {formatCalcNumber(component.mcgPerUnit, 3)} mcg per unit
                    </td>
                    <td className="px-3 py-2.5 font-mono font-medium text-ink tabular-nums">
                      {formatCalcNumber(component.deliveredMcg, 3)} mcg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[13.5px] leading-[1.55] text-eyebrow">
            The vial holds{" "}
            <span className="font-mono text-ink">
              {formatCalcNumber(worked.dosesPerVial, 0)}
            </span>{" "}
            whole draws of that size. The example figures show how the sums
            work. They are not a dose, and they do not suggest how much water to
            use.
          </p>
        </div>

        <KeyTakeaways
          variant="note"
          eyebrow="Maths, not prescriptions"
          title="Arithmetic reference only"
        >
          <p>
            Powder displacement is ignored and the mix is assumed to be even.
            The calculator does not recommend a combination, an amount or a
            schedule.
          </p>
        </KeyTakeaways>
      </section>

      <section
        id="notes"
        aria-labelledby="blend-notes-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div>
          <p className="eyebrow">Notes</p>
          <h2 id="blend-notes-heading" className="heading-section mt-2">
            About this blend
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-7">
          <MarkdownContent
            source={blend.notes}
            autoLinks={autoLinks}
            suppressCalculatorEmbed
          />
        </div>
      </section>

      {blend.faqs.length > 0 ? (
        <section
          id="faq"
          aria-labelledby="blend-faq-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Common questions</p>
            <h2 id="blend-faq-heading" className="heading-section mt-2">
              {blend.name} FAQ
            </h2>
          </div>
          <div className="card-surface px-5 py-2 sm:px-6">
            <FaqAccordion items={blend.faqs} />
          </div>
        </section>
      ) : null}

      {otherBlends.length > 0 ? (
        <section
          aria-labelledby="blend-more-heading"
          className="space-y-4"
        >
          <div>
            <p className="eyebrow">Keep reading</p>
            <h2 id="blend-more-heading" className="heading-section mt-2">
              Other blends
            </h2>
          </div>
          <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {otherBlends.map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/peptides/blends/${item.slug}`}
                  prefetch={false}
                  className="group card-interactive flex h-full items-center justify-between gap-3 p-4"
                >
                  <span className="font-serif text-[19px] text-ink group-hover:text-primary">
                    {item.name}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PageShell>
  );
}
