import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FaqAccordion, type FaqItem } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { CalculatorSkeleton } from "@/components/tools/calculator-skeleton";
import { ReconstitutionCalculator } from "@/components/tools/reconstitution-calculator";
import { NuqsProvider } from "@/components/tools/nuqs-provider";
import { ToolCrossLinks } from "@/components/tools/tool-cross-links";
import {
  LIMITS,
  MIN_MEASURABLE_UNITS,
  UNITS_PER_ML,
  calculateBlend,
  calculateReconstitution,
  serializeReconstitutionState,
  toQueryString,
} from "@/lib/calc";
import {
  getPeptideCalculatorPresets,
  getPerVialPages,
  getPublishedBlends,
} from "@/lib/data/index";
import { perVialHref } from "@/lib/peptides/per-vial";

export const metadata: Metadata = {
  title: "Peptide Reconstitution Calculator",
  description:
    "Calculate peptide concentration, syringe units (U-100, U-50, U-30), doses per vial, and days per vial for single vials or 2–4 peptide blends. Runs in your browser.",
};

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "Do U-100, U-50, and U-30 syringes hold different volumes per unit?",
    answer:
      "No. All three are standard U-100 insulin syringes, where 100 units equal 1.0 mL and every single unit equals 0.01 mL. The number after the dash is the barrel capacity: 100 units (1.0 mL), 50 units (0.5 mL), or 30 units (0.3 mL). Smaller barrels spread the marks further apart, which makes small draws easier to read.",
  },
  {
    question: "Why does the calculator warn when a draw is under 2 units?",
    answer:
      "Below 2 units (0.02 mL), small reading errors or dead space in the needle represent a large share of the intended amount. Adding more water to the vial lowers the concentration and spreads the same dose across more units on the barrel.",
  },
  {
    question: "How does blend mode work for two to four peptides in one vial?",
    answer:
      "In a mixed vial, every peptide sits in the same water volume, so one draw delivers all of them in the fixed ratio printed on the vial. Pick one peptide as the anchor, enter its target dose, and the calculator works out the draw volume plus how many micrograms of every other peptide come along in that draw.",
  },
  {
    question: "Why are doses per vial rounded down to a whole number?",
    answer:
      "A partial remnant left at the bottom of a vial does not make a full dose. Flooring doses per vial shows how many complete doses the vial holds on paper before normal syringe dead-space losses.",
  },
  {
    question: "Is any of my information stored or sent to a server?",
    answer:
      "No. All arithmetic runs locally in your browser. Inputs are reflected in the page URL only so you can bookmark or share a calculation, and nothing is logged or stored.",
  },
];

export default async function ReconstitutionCalculatorPage() {
  const [presets, blends, vialPages] = await Promise.all([
    getPeptideCalculatorPresets(),
    getPublishedBlends(),
    getPerVialPages(),
  ]);

  // Worked examples computed live through lib/calc (never hard-coded)
  const workedSingleInput = {
    vialMg: 5,
    waterMl: 2,
    doseMcg: 250,
    syringe: "U-100" as const,
    dosesPerWeek: 7,
  };
  const workedSingle = calculateReconstitution({
    vial: { value: workedSingleInput.vialMg, unit: "mg" },
    waterMl: workedSingleInput.waterMl,
    dose: { value: workedSingleInput.doseMcg, unit: "mcg" },
    syringe: workedSingleInput.syringe,
    dosesPerWeek: workedSingleInput.dosesPerWeek,
  });

  const workedBlendInput = {
    peptideAMg: 5,
    peptideBMg: 10,
    waterMl: 2,
    anchorDoseMcg: 250,
    syringe: "U-100" as const,
  };
  const workedBlend = calculateBlend({
    peptides: [
      { label: "Peptide A", vialMg: workedBlendInput.peptideAMg },
      { label: "Peptide B", vialMg: workedBlendInput.peptideBMg },
    ],
    waterMl: workedBlendInput.waterMl,
    anchorIndex: 0,
    dose: { value: workedBlendInput.anchorDoseMcg, unit: "mcg" },
    syringe: workedBlendInput.syringe,
  });

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Reconstitution calculator" },
      ]}
      eyebrow="Maths, not prescriptions"
      title="Peptide reconstitution calculator"
      subtitle="Enter vial strength, water volume, and target dose to work out concentration, syringe units, and whole doses per vial."
      currentPath="/tools/reconstitution-calculator"
      printCardMode
    >
      {/* Above-the-fold instrument */}
      <Suspense fallback={<CalculatorSkeleton label="reconstitution calculator" />}>
        <NuqsProvider>
          <ReconstitutionCalculator presets={presets} blendPresets={blends} />
        </NuqsProvider>
      </Suspense>

      {/* Maths, not advice note (D8) */}
      <div className="print-hide">
        <KeyTakeaways
          variant="note"
          eyebrow="Maths, not prescriptions"
          title="Arithmetic reference only"
        >
          <p>
            This calculator converts numbers you enter into concentrations and
            syringe markings. It does not recommend a dose, a frequency, or a
            dilution volume, and it does not replace prescribing instructions or
            a pharmacist&apos;s check. Approved commercial peptides such as
            semaglutide are supplied as pre-filled pens or tablets rather than
            dry vials.
          </p>
        </KeyTakeaways>
      </div>

      {/* Worked example (every output number from lib/calc) */}
      <section
        aria-labelledby="worked-example-heading"
        className="print-hide space-y-5"
      >
        <div>
          <p className="eyebrow">Step by step</p>
          <h2 id="worked-example-heading" className="heading-section mt-1.5">
            Worked examples
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card-surface p-5 sm:p-6 space-y-3">
            <p className="eyebrow text-primary">Single vial example</p>
            <h3 className="heading-sub">
              {workedSingleInput.vialMg} mg vial + {workedSingleInput.waterMl}{" "}
              mL water → {workedSingleInput.doseMcg} mcg dose
            </h3>
            <ol className="list-decimal space-y-2 pl-5 text-[15px] leading-[1.6] text-body marker:font-mono marker:text-[13px] marker:text-primary">
              <li>
                Convert the vial mass to micrograms:{" "}
                <span className="font-mono text-ink">
                  {workedSingleInput.vialMg} mg × 1,000 ={" "}
                  {formatCalcNumber(workedSingleInput.vialMg * 1000, 0)} mcg
                </span>
                .
              </li>
              <li>
                Divide by the water volume ({workedSingleInput.waterMl} mL):{" "}
                <span className="font-mono text-ink">
                  {formatCalcNumber(workedSingle.concentration.mcgPerMl, 0)}{" "}
                  mcg/mL
                </span>{" "}
                (
                <span className="font-mono text-ink">
                  {formatCalcNumber(workedSingle.concentration.mgPerMl, 2)}{" "}
                  mg/mL
                </span>
                ).
              </li>
              <li>
                Divide by {UNITS_PER_ML} units per mL to get strength per unit:{" "}
                <span className="font-mono text-ink">
                  {formatCalcNumber(workedSingle.concentration.mcgPerUnit, 2)}{" "}
                  mcg per unit
                </span>
                .
              </li>
              <li>
                Divide the target dose ({workedSingleInput.doseMcg} mcg) by{" "}
                {formatCalcNumber(workedSingle.concentration.mcgPerUnit, 2)}{" "}
                mcg/unit:{" "}
                <strong className="font-mono font-medium text-ink">
                  {formatCalcNumber(workedSingle.unitsToDraw, 2)} units (
                  {formatCalcNumber(workedSingle.mlToDraw, 4)} mL)
                </strong>{" "}
                on a {workedSingle.syringe} syringe.
              </li>
              <li>
                Whole doses per vial:{" "}
                <span className="font-mono text-ink">
                  {formatCalcNumber(workedSingle.dosesPerVial, 0)} doses
                </span>{" "}
                (covering{" "}
                <span className="font-mono text-ink">
                  {formatCalcNumber(workedSingle.daysPerVial, 1)} days
                </span>{" "}
                at {workedSingleInput.dosesPerWeek} doses per week).
              </li>
            </ol>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-3">
            <p className="eyebrow text-primary">Blend vial example</p>
            <h3 className="heading-sub">
              {workedBlendInput.peptideAMg} mg + {workedBlendInput.peptideBMg}{" "}
              mg in {workedBlendInput.waterMl} mL water
            </h3>
            <p className="text-[15px] leading-[1.6] text-body">
              Setting Peptide A ({workedBlendInput.peptideAMg} mg) as the anchor
              with a {workedBlendInput.anchorDoseMcg} mcg target dose gives a
              draw of{" "}
              <strong className="font-mono font-medium text-ink">
                {formatCalcNumber(workedBlend.unitsToDraw, 2)} units (
                {formatCalcNumber(workedBlend.mlToDraw, 4)} mL)
              </strong>
              .
            </p>
            <p className="text-[15px] leading-[1.6] text-body">
              Because Peptide B is present at{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(
                  workedBlend.components[1]?.ratioToAnchor,
                  2,
                )}
                ×
              </span>{" "}
              the mass of Peptide A in the same solution, that same{" "}
              {formatCalcNumber(workedBlend.unitsToDraw, 2)}-unit draw delivers{" "}
              <strong className="font-mono font-medium text-ink">
                {formatCalcNumber(
                  workedBlend.components[0]?.deliveredMcg,
                  0,
                )}{" "}
                mcg
              </strong>{" "}
              of Peptide A and{" "}
              <strong className="font-mono font-medium text-ink">
                {formatCalcNumber(
                  workedBlend.components[1]?.deliveredMcg,
                  0,
                )}{" "}
                mcg
              </strong>{" "}
              of Peptide B, for{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(workedBlend.dosesPerVial, 0)} whole doses
              </span>{" "}
              per vial.
            </p>
          </div>
        </div>
      </section>

      {/* How the maths works */}
      <section
        aria-labelledby="how-maths-works-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Formulas</p>
          <h2 id="how-maths-works-heading" className="heading-section mt-1.5">
            How the maths works
          </h2>
        </div>

        <div className="card-surface overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14.5px]">
            <thead>
              <tr className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                <th className="px-4 py-3 font-medium">Output</th>
                <th className="px-4 py-3 font-medium">Formula</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              <tr>
                <td className="px-4 py-3 font-medium text-ink">
                  Concentration (mcg/mL)
                </td>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  (Vial mg × 1,000) ÷ Water mL
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-ink">
                  Strength per syringe unit
                </td>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  Concentration (mcg/mL) ÷ {UNITS_PER_ML}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-ink">
                  Units to draw
                </td>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  (Target dose in mcg ÷ Concentration in mcg/mL) ×{" "}
                  {UNITS_PER_ML}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-ink">
                  Whole doses per vial
                </td>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  floor(Vial total mcg ÷ Target dose mcg)
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-ink">
                  Days per vial
                </td>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  (Whole doses × 7) ÷ Doses per week
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-ink">
                  Blend co-delivered dose
                </td>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  Anchor dose × (Other peptide mg ÷ Anchor peptide mg)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Assumptions and limits */}
      <section
        aria-labelledby="assumptions-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Scope and boundaries</p>
          <h2 id="assumptions-heading" className="heading-section mt-1.5">
            Assumptions and limits
          </h2>
        </div>

        <div className="card-surface p-5 sm:p-6">
          <ul className="list-disc space-y-2.5 pl-5 text-[15px] leading-[1.62] text-body prose-measure marker:text-primary">
            <li>
              Powder displacement is ignored, and complete, uniform mixing is
              assumed. Adding lyophilised peptide powder adds negligible liquid
              volume at milligram scales, though foaming or incomplete
              dissolution can skew real draws.
            </li>
            <li>
              Every barrel option (U-100, U-50, U-30) uses the standard 100
              insulin units per 1.0 mL scale. Do not apply these markings to
              U-40 veterinary syringes.
            </li>
            <li>
              Draws below {MIN_MEASURABLE_UNITS} units trigger a low-volume
              warning because tiny meniscus shifts produce large percentage
              errors. Draws above barrel capacity show how many separate draws
              would be required.
            </li>
            <li>
              Sanity limits reject obvious typing slips: vial mass must fall
              between {LIMITS.vialMg.min} mg and{" "}
              {formatCalcNumber(LIMITS.vialMg.max, 0)} mg, and diluent volume
              between {LIMITS.waterMl.min} mL and {LIMITS.waterMl.max} mL.
            </li>
            <li>
              Spotting unsafe products: clean arithmetic assumes the vial holds
              the exact mass printed on its label. Unregulated vials labelled
              for research use only are not audited for fill weight, purity, or
              sterility.
            </li>
          </ul>
        </div>
      </section>

      {/* Per-peptide preset links from DB */}
      {presets.length > 0 ? (
        <section
          aria-labelledby="peptide-presets-heading"
          className="print-hide space-y-4"
        >
          <div>
            <p className="eyebrow">Database presets</p>
            <h2 id="peptide-presets-heading" className="heading-section mt-1.5">
              Per-peptide preset links
            </h2>
            <p className="sub mt-2 prose-measure">
              Select a preset to load its sample vial size into the calculator
              above, or read the compound profile for regulatory and clinical
              context.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {presets.map((preset) => {
              const res = calculateReconstitution({
                vial: { value: preset.vialMg, unit: "mg" },
                waterMl: preset.waterMl,
                dose: { value: preset.targetDoseMcg, unit: "mcg" },
                syringe: preset.syringeType,
              });
              const qs = toQueryString({
                peptide: preset.slug,
                ...serializeReconstitutionState({
                  vial: preset.vialMg,
                  vialUnit: "mg",
                  water: preset.waterMl,
                  dose: preset.targetDoseMcg,
                  doseUnit: "mcg",
                  syringe: preset.syringeType,
                }),
              });

              return (
                <div
                  key={preset.slug}
                  className="card-surface flex flex-col justify-between gap-3 p-4 sm:p-5"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-serif text-[20px] text-ink">
                        {preset.name}
                      </span>
                      <LegalStatusBadge status={preset.legalStatus} size="sm" />
                    </div>
                    <p className="font-mono text-[13px] text-eyebrow tabular-nums">
                      {preset.vialMg} mg vial · {preset.waterMl} mL water ·{" "}
                      {preset.targetDoseMcg} mcg →{" "}
                      <strong className="font-medium text-ink">
                        {formatCalcNumber(res.unitsToDraw, 2)} units
                      </strong>{" "}
                      ({formatCalcNumber(res.dosesPerVial, 0)} doses)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-[13.5px]">
                    <Link
                      href={`/tools/reconstitution-calculator?${qs}`}
                      prefetch={false}
                      className="font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
                    >
                      Load preset in calculator
                    </Link>
                    <Link
                      href={`/peptides/${preset.slug}`}
                      prefetch={false}
                      className="inline-flex items-center gap-1 text-eyebrow hover:text-primary"
                    >
                      <span>Read profile</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Per-vial pages and blend profiles (only listed when published) */}
      {vialPages.length > 0 ? (
        <section
          aria-labelledby="vial-pages-heading"
          className="print-hide space-y-4"
        >
          <div>
            <p className="eyebrow">By vial size</p>
            <h2 id="vial-pages-heading" className="heading-section mt-1.5">
              Maths for a specific vial
            </h2>
            <p className="sub mt-2 prose-measure">
              Each page opens this calculator filled in for one peptide and one
              vial size, with notes written for that size.
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {vialPages.map((page) => (
              <li key={page.slug}>
                <Link
                  href={perVialHref(page.peptideSlug, page.vialMg)}
                  prefetch={false}
                  className="card-interactive flex h-full items-start justify-between gap-2 p-4"
                >
                  <span className="font-serif text-[18px] text-ink">
                    {page.peptideName}
                    <span className="mt-1 block font-mono text-[12.5px] text-eyebrow tabular-nums">
                      {formatCalcNumber(page.vialMg, 3)} mg vial
                    </span>
                  </span>
                  <LegalStatusBadge status={page.legalStatus} size="sm" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {blends.length > 0 ? (
        <section
          aria-labelledby="blend-pages-heading"
          className="print-hide space-y-4"
        >
          <div>
            <p className="eyebrow">Mixed vials</p>
            <h2 id="blend-pages-heading" className="heading-section mt-1.5">
              Blend profiles
            </h2>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {blends.map((blend) => (
              <li key={blend.slug}>
                <Link
                  href={`/peptides/blends/${blend.slug}`}
                  prefetch={false}
                  className="card-interactive flex h-full flex-col gap-1.5 p-4"
                >
                  <span className="font-serif text-[18px] text-ink">
                    {blend.name}
                  </span>
                  <span className="text-[14px] leading-[1.5] text-body">
                    {blend.summary}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* FAQ */}
      <section aria-labelledby="recon-faq-heading" className="print-hide space-y-3">
        <div>
          <p className="eyebrow">Common questions</p>
          <h2 id="recon-faq-heading" className="heading-section mt-1.5">
            Reconstitution calculator FAQ
          </h2>
        </div>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>

      <ToolCrossLinks current="reconstitution" />
    </PageShell>
  );
}
