import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FaqAccordion, type FaqItem } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { PageShell } from "@/components/site/page-shell";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { CalculatorSkeleton } from "@/components/tools/calculator-skeleton";
import { DoseCalculator } from "@/components/tools/dose-calculator";
import { NuqsProvider } from "@/components/tools/nuqs-provider";
import { ToolCrossLinks } from "@/components/tools/tool-cross-links";
import {
  MIN_MEASURABLE_UNITS,
  UNITS_PER_ML,
  calculateDoseToUnits,
  calculateReconstitution,
  serializeDoseToUnitsState,
  toQueryString,
} from "@/lib/calc";
import { getPeptideCalculatorPresets } from "@/lib/data/index";

export const metadata: Metadata = {
  title: "Peptide Dose-to-Units Calculator",
  description:
    "Convert a target dose and known solution concentration into U-100, U-50, or U-30 syringe units with low-volume and over-capacity error warnings.",
};

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "When should I use this instead of the reconstitution calculator?",
    answer:
      "Use this tool when the solution is already mixed or dispensed with a printed strength per millilitre, such as 2.5 mg/mL or 5,000 mcg/mL. If you are starting from dry powder milligrams and water millilitres, use the reconstitution calculator.",
  },
  {
    question: "Why does a draw under 2 units trigger a warning?",
    answer:
      "Two units on a U-100 syringe equal 0.02 mL. At that scale, half a tick of misalignment shifts the delivered amount by 25% or more. Lowering the solution concentration makes the draw larger and easier to read.",
  },
  {
    question: "What if the calculated units exceed my syringe capacity?",
    answer:
      "The calculator flags the over-capacity draw immediately and shows how many equal draws would be needed for that syringe barrel. Switching to a larger barrel (for example U-100 instead of U-30) or checking whether mg and mcg were mixed up often resolves the mismatch.",
  },
  {
    question: "What happens if my draw lands between whole tick marks?",
    answer:
      "When a result is not a whole unit, the calculator prints both the nearest half-unit and nearest whole-unit marks along with the exact dose each mark delivers and the percentage difference from your target.",
  },
];

export default async function DoseCalculatorPage() {
  const peptidePresets = await getPeptideCalculatorPresets();

  // Worked examples computed through lib/calc
  const normalExample = calculateDoseToUnits({
    dose: { value: 250, unit: "mcg" },
    concentration: { value: 2.5, unit: "mg" },
    syringe: "U-100",
  });

  const lowVolumeExample = calculateDoseToUnits({
    dose: { value: 50, unit: "mcg" },
    concentration: { value: 5, unit: "mg" },
    syringe: "U-100",
  });

  // Derive quick concentration presets from DB peptide presets via lib/calc
  const quickPresets = peptidePresets.map((preset) => {
    const recon = calculateReconstitution({
      vial: { value: preset.vialMg, unit: "mg" },
      waterMl: preset.waterMl,
      dose: { value: preset.targetDoseMcg, unit: "mcg" },
      syringe: preset.syringeType,
    });
    const concMgPerMl = recon.concentration.mgPerMl ?? 1;
    const qs = toQueryString(
      serializeDoseToUnitsState({
        dose: preset.targetDoseMcg,
        doseUnit: "mcg",
        concentration: concMgPerMl,
        concentrationUnit: "mg",
        syringe: preset.syringeType,
      }),
    );
    return {
      slug: preset.slug,
      name: preset.name,
      concMgPerMl,
      doseMcg: preset.targetDoseMcg,
      units: recon.unitsToDraw,
      href: `/tools/dose-calculator?${qs}`,
    };
  });

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Dose-to-units calculator" },
      ]}
      eyebrow="Maths, not prescriptions"
      title="Dose-to-units calculator"
      subtitle="Enter a target dose and known concentration per millilitre to find syringe units, with built-in low-volume and barrel-capacity checks."
      currentPath="/tools/dose-calculator"
      printCardMode
    >
      <Suspense fallback={<CalculatorSkeleton label="dose-to-units calculator" />}>
        <NuqsProvider>
          <DoseCalculator />
        </NuqsProvider>
      </Suspense>

      <div className="print-hide">
        <KeyTakeaways
          variant="note"
          eyebrow="Maths, not prescriptions"
          title="Check the concentration label before you draw"
        >
          <p>
            This tool converts a dose and a known concentration into syringe
            units. It does not check whether a dose is safe or appropriate for
            you. Always read whether a vial label states strength in mg/mL,
            mcg/mL, or IU/mL before entering numbers.
          </p>
        </KeyTakeaways>
      </div>

      {/* Worked examples */}
      <section
        aria-labelledby="dose-worked-heading"
        className="print-hide space-y-5"
      >
        <div>
          <p className="eyebrow">Step by step</p>
          <h2 id="dose-worked-heading" className="heading-section mt-1.5">
            Worked examples
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card-surface p-5 sm:p-6 space-y-3">
            <p className="eyebrow text-primary">Standard draw</p>
            <h3 className="heading-sub">
              250 mcg from a 2.5 mg/mL solution
            </h3>
            <ol className="list-decimal space-y-2 pl-5 text-[15px] leading-[1.6] text-body marker:font-mono marker:text-[13px] marker:text-primary">
              <li>
                Put both figures in micrograms:{" "}
                <span className="font-mono text-ink">
                  2.5 mg/mL ={" "}
                  {formatCalcNumber(normalExample.concentration.mcgPerMl, 0)}{" "}
                  mcg/mL
                </span>
                .
              </li>
              <li>
                Divide dose by concentration for volume in mL:{" "}
                <span className="font-mono text-ink">
                  250 ÷{" "}
                  {formatCalcNumber(normalExample.concentration.mcgPerMl, 0)} ={" "}
                  {formatCalcNumber(normalExample.mlToDraw, 4)} mL
                </span>
                .
              </li>
              <li>
                Multiply mL by {UNITS_PER_ML} units/mL:{" "}
                <strong className="font-mono font-medium text-ink">
                  {formatCalcNumber(normalExample.unitsToDraw, 2)} units
                </strong>{" "}
                on a {normalExample.syringe} syringe (
                {formatCalcNumber(normalExample.concentration.mcgPerUnit, 2)}{" "}
                mcg per unit).
              </li>
            </ol>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-3">
            <p className="eyebrow text-status-research-fg">
              Low-volume warning example
            </p>
            <h3 className="heading-sub">50 mcg from a 5 mg/mL solution</h3>
            <p className="text-[15px] leading-[1.6] text-body">
              At{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(lowVolumeExample.concentration.mcgPerUnit, 2)}{" "}
                mcg per unit
              </span>
              , a 50 mcg dose equals just{" "}
              <strong className="font-mono font-medium text-ink">
                {formatCalcNumber(lowVolumeExample.unitsToDraw, 2)} unit (
                {formatCalcNumber(lowVolumeExample.mlToDraw, 4)} mL)
              </strong>
              . Because that sits below {MIN_MEASURABLE_UNITS} units, the tool
              flags it automatically so tiny measurement errors are caught
              before drawing.
            </p>
          </div>
        </div>
      </section>

      {/* How the maths works */}
      <section
        aria-labelledby="dose-formula-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Formulas</p>
          <h2 id="dose-formula-heading" className="heading-section mt-1.5">
            How the maths works
          </h2>
        </div>

        <div className="card-surface p-5 sm:p-6 space-y-3 prose-measure">
          <p className="font-mono text-[14px] text-ink">
            Volume (mL) = Target dose ÷ Concentration per mL
          </p>
          <p className="font-mono text-[14px] text-ink">
            Syringe units = Volume (mL) × {UNITS_PER_ML}
          </p>
          <p className="text-[15px] leading-[1.62] text-body">
            Both the dose and the concentration must be in the same unit before
            dividing (1 mg = 1,000 mcg). If both are entered in IU, no mass
            conversion is needed. If one is in IU and the other is in mg or mcg,
            you must pick a substance with a published WHO/NIBSC conversion
            factor (growth hormone or human insulin).
          </p>
        </div>
      </section>

      {/* Assumptions and limits */}
      <section
        aria-labelledby="dose-limits-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Scope and boundaries</p>
          <h2 id="dose-limits-heading" className="heading-section mt-1.5">
            Assumptions and limits
          </h2>
        </div>

        <div className="card-surface p-5 sm:p-6">
          <ul className="list-disc space-y-2.5 pl-5 text-[15px] leading-[1.62] text-body prose-measure marker:text-primary">
            <li>
              Assumes a U-100 insulin scale (1 unit = 0.01 mL) across U-100,
              U-50, and U-30 barrels.
            </li>
            <li>
              Triggers a warning below {MIN_MEASURABLE_UNITS} units, above the
              chosen syringe&apos;s capacity, or when the exact result falls
              between whole marks.
            </li>
            <li>
              Does not account for needle dead space or unverified vial
              concentration. Read the syringe at the leading edge of the rubber
              stopper.
            </li>
          </ul>
        </div>
      </section>

      {/* Preset links */}
      {quickPresets.length > 0 ? (
        <section
          aria-labelledby="dose-presets-heading"
          className="print-hide space-y-4"
        >
          <div>
            <p className="eyebrow">Quick examples</p>
            <h2 id="dose-presets-heading" className="heading-section mt-1.5">
              Preset concentration links
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickPresets.map((item) => (
              <Link
                key={item.slug}
                href={item.href}
                prefetch={false}
                className="card-interactive p-4 space-y-1.5"
              >
                <p className="font-serif text-[18px] text-ink">{item.name}</p>
                <p className="font-mono text-[12.5px] text-eyebrow tabular-nums">
                  {item.doseMcg} mcg @ {formatCalcNumber(item.concMgPerMl, 2)}{" "}
                  mg/mL
                </p>
                <p className="font-mono text-[13px] font-medium text-primary tabular-nums">
                  → {formatCalcNumber(item.units, 2)} units
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* FAQ */}
      <section aria-labelledby="dose-faq-heading" className="print-hide space-y-3">
        <div>
          <p className="eyebrow">Common questions</p>
          <h2 id="dose-faq-heading" className="heading-section mt-1.5">
            Dose-to-units FAQ
          </h2>
        </div>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>

      <ToolCrossLinks current="dose" />
    </PageShell>
  );
}
