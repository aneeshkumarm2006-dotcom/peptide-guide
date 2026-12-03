import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { CalculatorSkeleton } from "@/components/tools/calculator-skeleton";
import { NuqsProvider } from "@/components/tools/nuqs-provider";
import { ReconstitutionCalculator } from "@/components/tools/reconstitution-calculator";
import { ToolCrossLinks } from "@/components/tools/tool-cross-links";
import { UNITS_PER_ML, calculateReconstitution } from "@/lib/calc";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  getPerVialPageBySlug,
  getPerVialPageSlugs,
  getPerVialPagesForPeptide,
} from "@/lib/data/index";
import { MarkdownContent } from "@/lib/markdown/index";
import {
  perVialCalculatorDefaults,
  perVialHref,
  perVialTitle,
} from "@/lib/peptides/per-vial";
import { absoluteUrl } from "@/lib/site";

export const ensureStatic = "navigation";

interface PerVialPageProps {
  params: Promise<{ vial: string }>;
}

export async function generateStaticParams(): Promise<
  Array<{ vial: string }>
> {
  try {
    const slugs = await getPerVialPageSlugs();
    if (slugs.length > 0) {
      return slugs.map((vial) => ({ vial }));
    }
  } catch {
    // Allow static analysis if MongoDB is unavailable during build.
  }
  // No page is published yet: this placeholder renders as a 404.
  return [{ vial: "semaglutide-5" }];
}

export async function generateMetadata({
  params,
}: PerVialPageProps): Promise<Metadata> {
  const { vial } = await params;
  const page = await getPerVialPageBySlug(vial);
  if (!page) {
    return { title: "Vial page not found" };
  }
  const title = `${page.peptideName} ${formatCalcNumber(page.vialMg, 3)} mg vial: reconstitution maths`;
  return {
    title,
    description:
      page.note.metaDescription?.trim() ||
      `Reconstitution maths for a ${formatCalcNumber(page.vialMg, 3)} mg vial of ${page.peptideName}: concentration, syringe units and doses per vial.`,
    alternates: {
      canonical: absoluteUrl(perVialHref(page.peptideSlug, page.vialMg)),
    },
  };
}

export default async function PerVialPage({ params }: PerVialPageProps) {
  const { vial } = await params;
  const [page, autoLinks] = await Promise.all([
    getPerVialPageBySlug(vial),
    getAutoLinkCatalog(),
  ]);
  if (!page) notFound();

  const { peptide, note } = page;
  const defaults = perVialCalculatorDefaults(peptide, note);
  const siblings = (await getPerVialPagesForPeptide(peptide.slug)).filter(
    (item) => item.slug !== page.slug,
  );

  // Worked arithmetic, computed through lib/calc.
  const worked = calculateReconstitution({
    vial: { value: defaults.vialMg, unit: "mg" },
    waterMl: defaults.waterMl,
    dose: { value: defaults.targetDoseMcg, unit: "mcg" },
    syringe: defaults.syringeType,
  });

  const title = perVialTitle(peptide.name, note.vialMg);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Reconstitution calculator", href: "/tools/reconstitution-calculator" },
        { label: `${peptide.name} ${formatCalcNumber(note.vialMg, 3)} mg` },
      ]}
      eyebrow="Maths, not prescriptions"
      title={title}
      subtitle={`A ${formatCalcNumber(defaults.vialMg, 3)} mg vial mixed with ${formatCalcNumber(defaults.waterMl, 3)} mL of water holds ${formatCalcNumber(worked.concentration.mcgPerUnit, 3)} mcg in each syringe unit. The calculator below is filled in for that vial. Change any number.`}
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
      currentPath={perVialHref(peptide.slug, note.vialMg)}
      printCardMode
    >
      <Suspense
        fallback={<CalculatorSkeleton label="reconstitution calculator" />}
      >
        <NuqsProvider>
          <ReconstitutionCalculator
            presets={[]}
            initial={{
              single: {
                label: `${peptide.name} ${formatCalcNumber(note.vialMg, 3)} mg vial`,
                vialMg: defaults.vialMg,
                waterMl: defaults.waterMl,
                targetDoseMcg: defaults.targetDoseMcg,
                syringeType: defaults.syringeType,
              },
            }}
          />
        </NuqsProvider>
      </Suspense>

      <div className="print-hide">
        <KeyTakeaways
          variant="note"
          eyebrow="Maths, not prescriptions"
          title="Arithmetic reference only"
        >
          <p>
            The starting numbers are an example to show how the sums work, not
            a dose to follow. The page does not recommend a dose, a schedule or
            an amount of water.
          </p>
        </KeyTakeaways>
      </div>

      <section
        aria-labelledby="vial-worked-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Step by step</p>
          <h2 id="vial-worked-heading" className="heading-section mt-1.5">
            The sums for this vial
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-6">
          <ol className="list-decimal space-y-2 pl-5 text-[15px] leading-[1.6] text-body marker:font-mono marker:text-[13px] marker:text-primary">
            <li>
              Convert the vial to micrograms:{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(defaults.vialMg, 3)} mg × 1,000 ={" "}
                {formatCalcNumber(defaults.vialMg * 1000, 0)} mcg
              </span>
              .
            </li>
            <li>
              Divide by the water ({formatCalcNumber(defaults.waterMl, 3)} mL):{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(worked.concentration.mcgPerMl, 2)} mcg/mL
              </span>
              .
            </li>
            <li>
              Divide by {UNITS_PER_ML} units per mL:{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(worked.concentration.mcgPerUnit, 3)} mcg per
                unit
              </span>
              .
            </li>
            <li>
              A {formatCalcNumber(defaults.targetDoseMcg, 3)} mcg amount reads{" "}
              <strong className="font-mono font-medium text-ink">
                {formatCalcNumber(worked.unitsToDraw, 2)} units
              </strong>{" "}
              ({formatCalcNumber(worked.mlToDraw, 4)} mL) on a{" "}
              {worked.syringe} syringe.
            </li>
            <li>
              The vial holds{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(worked.dosesPerVial, 0)}
              </span>{" "}
              whole amounts of that size.
            </li>
          </ol>
        </div>
      </section>

      <section
        aria-labelledby="vial-notes-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">About this vial size</p>
          <h2 id="vial-notes-heading" className="heading-section mt-1.5">
            {formatCalcNumber(note.vialMg, 3)} mg of {peptide.name}
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-7">
          <MarkdownContent
            source={note.notes}
            autoLinks={autoLinks}
            currentEntity={{ type: "peptide", slug: peptide.slug }}
            suppressCalculatorEmbed
          />
        </div>
      </section>

      <section
        aria-labelledby="vial-storage-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Storage</p>
          <h2 id="vial-storage-heading" className="heading-section mt-1.5">
            Storage before and after mixing
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-6">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
          <p className="mt-4 text-[14px] leading-[1.55] text-body">
            Count the days left inside a cited limit with the{" "}
            <Link
              href="/tools/shelf-life-calculator"
              prefetch={false}
              className="font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
            >
              shelf-life calculator
            </Link>
            , or see how long an amount lasts in the body with the{" "}
            <Link
              href="/tools/half-life-calculator"
              prefetch={false}
              className="font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
            >
              half-life calculator
            </Link>
            .
          </p>
        </div>
      </section>

      <section
        aria-labelledby="vial-more-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Keep reading</p>
          <h2 id="vial-more-heading" className="heading-section mt-1.5">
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
          {siblings.map((item) => (
            <li key={item.slug}>
              <Link
                href={perVialHref(item.peptideSlug, item.vialMg)}
                prefetch={false}
                className="group card-interactive flex h-full items-center justify-between gap-3 p-4"
              >
                <span className="font-serif text-[19px] text-ink group-hover:text-primary">
                  {formatCalcNumber(item.vialMg, 3)} mg vial maths
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ToolCrossLinks current="reconstitution" />
    </PageShell>
  );
}
