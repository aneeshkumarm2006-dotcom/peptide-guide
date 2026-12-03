import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { FaqAccordion, type FaqItem } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { PageShell } from "@/components/site/page-shell";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { CalculatorSkeleton } from "@/components/tools/calculator-skeleton";
import { ToolCrossLinks } from "@/components/tools/tool-cross-links";
import { UnitConverter } from "@/components/tools/unit-converter";
import { NuqsProvider } from "@/components/tools/nuqs-provider";
import {
  IU_SUBSTANCES,
  IU_SUBSTANCE_IDS,
  convertUnits,
  serializeConverterState,
  toQueryString,
  type ConversionInput,
} from "@/lib/calc";

export const metadata: Metadata = {
  title: "Peptide Unit Converter (mcg, mg, IU)",
  description:
    "Convert micrograms, milligrams, and International Units (IU) using cited WHO/NIBSC factors for growth hormone and human insulin, with notes where IU does not apply.",
};

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "How many micrograms are in a milligram?",
    answer:
      "Exactly 1,000 micrograms (mcg) equal 1 milligram (mg). Multiply mg by 1,000 to get mcg, or divide mcg by 1,000 to get mg. This mass ratio is identical for every peptide and medicine.",
  },
  {
    question: "Why can I not convert IU to mg for every peptide?",
    answer:
      "An International Unit (IU) measures biological activity against a specific reference standard, not physical weight. Only substances with a published mass-to-activity standard have a conversion factor. Most synthetic peptides are weighed strictly in mg and mcg.",
  },
  {
    question: "Why does hCG return no fixed conversion between IU and mg?",
    answer:
      "The WHO 5th International Standard for chorionic gonadotrophin (NIBSC 07/364) assigns the same ampoule 179 IU for immunoassay calibration and 162 IU for bioassay calibration. Because unitage varies by assay method, hCG vials and doses should stay in IU throughout without converting to mass.",
  },
  {
    question: "Why is human insulin's IU conversion labelled an approximation?",
    answer:
      "The current WHO 2nd International Standard for human insulin (NIBSC 11/212) cites 1 IU = 0.0347 mg for pure insulin, whereas the older 83/500 standard defined 1 IU as 0.03846 mg of that reference preparation. Always dose insulin by the units printed on its commercial label rather than converting to weight.",
  },
];

interface QuickPresetSpec {
  label: string;
  input: ConversionInput;
}

const PRESET_SPECS: readonly QuickPresetSpec[] = [
  {
    label: "250 mcg → mg",
    input: { value: 250, from: "mcg", to: "mg" },
  },
  {
    label: "0.5 mg → mcg",
    input: { value: 0.5, from: "mg", to: "mcg" },
  },
  {
    label: "4 IU → mg (HGH)",
    input: { value: 4, from: "iu", to: "mg", substance: "hgh" },
  },
  {
    label: "10 IU → mg (Human insulin)",
    input: { value: 10, from: "iu", to: "mg", substance: "insulin" },
  },
  {
    label: "500 IU → mg (hCG note)",
    input: { value: 500, from: "iu", to: "mg", substance: "hcg" },
  },
];

export default function UnitConverterPage() {
  // All worked examples computed live via lib/calc
  const massWorked = convertUnits({ value: 250, from: "mcg", to: "mg" });
  const hghWorked = convertUnits({
    value: 4,
    from: "iu",
    to: "mg",
    substance: "hgh",
  });
  const insulinWorked = convertUnits({
    value: 10,
    from: "iu",
    to: "mg",
    substance: "insulin",
  });

  const substances = IU_SUBSTANCE_IDS.map((id) => IU_SUBSTANCES[id]);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Unit converter" },
      ]}
      eyebrow="Maths, not prescriptions"
      title="Peptide unit converter (mcg, mg, IU)"
      subtitle="Convert between micrograms, milligrams, and substance-specific International Units with cited WHO/NIBSC reference standards."
      currentPath="/tools/unit-converter"
      printCardMode
    >
      <Suspense fallback={<CalculatorSkeleton label="unit converter" />}>
        <NuqsProvider>
          <UnitConverter />
        </NuqsProvider>
      </Suspense>

      <div className="print-hide">
        <KeyTakeaways
          variant="note"
          eyebrow="Maths, not prescriptions"
          title="Weight and biological activity are different scales"
        >
          <p>
            Micrograms and milligrams always convert by a fixed factor of 1,000.
            International Units (IU) measure biological potency against a named
            reference standard, so converting IU to weight only works for
            substances with an established published factor. Never substitute an
            estimated mass conversion for the unit printed on an approved
            medicine label.
          </p>
        </KeyTakeaways>
      </div>

      {/* Worked examples computed via lib/calc */}
      <section
        aria-labelledby="conv-worked-heading"
        className="print-hide space-y-5"
      >
        <div>
          <p className="eyebrow">Step by step</p>
          <h2 id="conv-worked-heading" className="heading-section mt-1.5">
            Worked examples
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="card-surface p-5 space-y-2">
            <p className="eyebrow text-primary">Mass (exact)</p>
            <h3 className="heading-sub">250 mcg to mg</h3>
            <p className="font-mono text-[14px] text-ink">
              250 ÷ 1,000 = {formatCalcNumber(massWorked.value, 6)} mg
            </p>
            <p className="text-[14.5px] leading-[1.58] text-body">
              Divide micrograms by 1,000 to get milligrams; multiply milligrams
              by 1,000 to get micrograms.
            </p>
          </div>

          <div className="card-surface p-5 space-y-2">
            <p className="eyebrow text-primary">Growth hormone (HGH)</p>
            <h3 className="heading-sub">4 IU to mg</h3>
            <p className="font-mono text-[14px] text-ink">
              4 ÷ 3 = {formatCalcNumber(hghWorked.value, 4)} mg
            </p>
            <p className="text-[14.5px] leading-[1.58] text-body">
              Uses the WHO somatropin standard factor ({hghWorked.factorText}).
            </p>
          </div>

          <div className="card-surface p-5 space-y-2">
            <p className="eyebrow text-primary">Human insulin</p>
            <h3 className="heading-sub">10 IU to mg</h3>
            <p className="font-mono text-[14px] text-ink">
              10 × 0.0347 = {formatCalcNumber(insulinWorked.value, 4)} mg
            </p>
            <p className="text-[14.5px] leading-[1.58] text-body">
              Uses pure human insulin specific activity (
              {insulinWorked.factorText}); approximate only.
            </p>
          </div>
        </div>
      </section>

      {/* Cited IU factors table */}
      <section
        aria-labelledby="conv-factors-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">How the maths works</p>
          <h2 id="conv-factors-heading" className="heading-section mt-1.5">
            Cited IU conversion factors
          </h2>
          <p className="sub mt-2 prose-measure">
            Every IU factor used by this converter is pulled directly from its
            primary reference leaflet. Substances without a single verifiable
            factor return an explanation instead of a guessed number.
          </p>
        </div>

        <div className="card-surface overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                <th className="px-4 py-3 font-medium">Substance</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">
                  Published factor
                </th>
                <th className="px-4 py-3 font-medium">Notes</th>
                <th className="px-4 py-3 font-medium">Primary source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {substances.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 font-medium text-ink align-top">
                    {entry.label}
                  </td>
                  <td className="px-4 py-3 font-mono text-[13px] text-ink-2 whitespace-nowrap align-top">
                    {entry.factorText ?? "None"}
                  </td>
                  <td className="px-4 py-3 text-body align-top max-w-[38ch]">
                    {entry.note}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <ul className="space-y-1.5">
                      {entry.citations.map((citation) => (
                        <li key={citation.url}>
                          <a
                            href={citation.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-baseline gap-1 font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
                          >
                            <span>{citation.title}</span>
                            <ExternalLink
                              className="h-3 w-3 shrink-0 self-center"
                              aria-hidden="true"
                            />
                          </a>
                          <span className="block font-mono text-[11.5px] text-eyebrow">
                            Checked {citation.checked}
                          </span>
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

      {/* Assumptions and limits */}
      <section
        aria-labelledby="conv-limits-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Scope and boundaries</p>
          <h2 id="conv-limits-heading" className="heading-section mt-1.5">
            Assumptions and limits
          </h2>
        </div>

        <div className="card-surface p-5 sm:p-6">
          <ul className="list-disc space-y-2.5 pl-5 text-[15px] leading-[1.62] text-body prose-measure marker:text-primary">
            <li>
              Mass conversions (mcg ↔ mg) are exact and apply to all compounds.
            </li>
            <li>
              IU factors apply strictly to the specific substance named: a
              somatropin factor cannot be applied to insulin, hCG, or research
              peptides.
            </li>
            <li>
              Insulin analogues (such as insulin lispro, glargine, or aspart)
              have their own molecular weights and potencies; the 0.0347 mg/IU
              figure applies to pure human insulin only.
            </li>
            <li>
              If a vial and a dose are both labelled in IU (as with hCG), enter
              both in IU inside the reconstitution calculator so no mass
              conversion is needed.
            </li>
          </ul>
        </div>
      </section>

      {/* Quick preset links */}
      <section
        aria-labelledby="conv-presets-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Quick conversions</p>
          <h2 id="conv-presets-heading" className="heading-section mt-1.5">
            Preset conversion links
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRESET_SPECS.map((preset) => {
            const out = convertUnits(preset.input);
            const qs = toQueryString(
              serializeConverterState({
                value: preset.input.value,
                from: preset.input.from,
                to: preset.input.to,
                substance: preset.input.substance,
              }),
            );
            return (
              <Link
                key={preset.label}
                href={`/tools/unit-converter?${qs}`}
                prefetch={false}
                className="card-interactive p-4 space-y-1.5"
              >
                <p className="font-medium text-ink">{preset.label}</p>
                <p className="font-mono text-[13px] text-primary tabular-nums">
                  {out.status === "ok" && out.value !== null
                    ? `= ${formatCalcNumber(out.value, 4)} ${out.to === "iu" ? "IU" : out.to}`
                    : "Explains why no fixed factor exists"}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="conv-faq-heading" className="print-hide space-y-3">
        <div>
          <p className="eyebrow">Common questions</p>
          <h2 id="conv-faq-heading" className="heading-section mt-1.5">
            Unit converter FAQ
          </h2>
        </div>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>

      <ToolCrossLinks current="converter" />
    </PageShell>
  );
}
