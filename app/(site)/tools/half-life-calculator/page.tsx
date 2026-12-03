import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { FaqAccordion, type FaqItem } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { HalfLifeCalculator } from "@/components/tools/half-life-calculator";
import { ToolCrossLinks } from "@/components/tools/tool-cross-links";
import {
  ELAPSED_MAX_HOURS,
  TIME_UNIT_LABELS,
  bestTimeUnit,
  calculateClearance,
  clearanceMilestones,
} from "@/lib/calc";
import { getHalfLifeToolEntries } from "@/lib/data/index";

export const metadata: Metadata = {
  title: "Peptide Half-Life and Clearance Calculator",
  description:
    "Work out how much of a dose is left after a set time from a cited half-life or your own figure. Browser-only maths with the formula shown. Maths, not prescriptions.",
};

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "What does a half-life actually tell me?",
    answer:
      "It is the time it takes for the amount of a substance in the blood to fall by half. After one half-life, half is left. After two, a quarter. The figure comes from studies that measured blood levels in a group of people, so it describes an average, not you.",
  },
  {
    question: "Does the tool say when a peptide stops having an effect?",
    answer:
      "No. A substance can still act at low levels, and some effects outlast the drug in the blood. The tool only does the arithmetic on the half-life you give it. It makes no claim about effects, safety or timing of anything you take.",
  },
  {
    question: "Why do some peptides have no half-life listed here?",
    answer:
      "The list holds only peptides with a published half-life and a named source. Where we could not find a figure we trust, there is nothing to pick, and the tool does not guess. You can still type in a figure from your own source.",
  },
  {
    question: "What does first-order elimination mean?",
    answer:
      "It means the body removes the same share of what is left in each time step, so the amount follows a smooth halving curve. Real drugs can deviate: some are absorbed slowly from the injection site, some bind to proteins, and some are cleared by processes that saturate.",
  },
  {
    question: "Is anything I enter stored or sent to a server?",
    answer:
      "No. The arithmetic runs in your browser. Nothing you type is saved or transmitted.",
  },
];

export default async function HalfLifeCalculatorPage() {
  const entries = await getHalfLifeToolEntries();

  // Worked example, computed through lib/calc.
  const exampleHalfLifeHours = 24;
  const exampleElapsedDays = 3;
  const exampleAmount = 1000;
  const example = calculateClearance({
    halfLifeHours: exampleHalfLifeHours,
    elapsed: { value: exampleElapsedDays, unit: "days" },
    amount: exampleAmount,
  });
  const exampleMilestones = clearanceMilestones(exampleHalfLifeHours, 3);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Half-life calculator" },
      ]}
      eyebrow="Maths, not prescriptions"
      title="Peptide half-life and clearance calculator"
      subtitle="Enter a half-life and the time since a dose to see how much is left. Pick a peptide with a cited half-life, or type your own figure."
      currentPath="/tools/half-life-calculator"
      printCardMode
    >
      <HalfLifeCalculator entries={entries} />

      <div className="print-hide">
        <KeyTakeaways
          variant="note"
          eyebrow="Maths, not prescriptions"
          title="Arithmetic on a published average"
        >
          <p>
            The calculator halves a number over and over. It does not tell you
            when to take, skip or stop anything, and a half-life measured in a
            study group is not a prediction for one person.
          </p>
        </KeyTakeaways>
      </div>

      <section
        aria-labelledby="hl-example-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Step by step</p>
          <h2 id="hl-example-heading" className="heading-section mt-1.5">
            Worked example
          </h2>
        </div>
        <div className="card-surface space-y-3 p-5 sm:p-6">
          <p className="prose-measure text-[15px] leading-[1.62] text-body">
            Take a half-life of{" "}
            <span className="font-mono text-ink">
              {exampleHalfLifeHours} hours
            </span>{" "}
            and look at{" "}
            <span className="font-mono text-ink">{exampleElapsedDays} days</span>{" "}
            ({example.elapsedHours} hours) after a dose of{" "}
            {formatCalcNumber(exampleAmount, 0)} units of anything. That is{" "}
            <span className="font-mono text-ink">
              {formatCalcNumber(example.halfLivesElapsed, 3)}
            </span>{" "}
            half-lives, so{" "}
            <strong className="font-mono font-medium text-ink">
              {formatCalcNumber(example.remainingAmount, 3)}
            </strong>{" "}
            are left (
            {formatCalcNumber(example.remainingPercent, 3)}%) and{" "}
            {formatCalcNumber(example.clearedAmount, 3)} are cleared.
          </p>
          <ul className="space-y-1.5 font-mono text-[13.5px] text-ink-2 tabular-nums">
            {exampleMilestones.map((row) => (
              <li key={row.halfLives}>
                After {row.halfLives} half-{row.halfLives === 1 ? "life" : "lives"}{" "}
                ({formatCalcNumber(row.hours, 3)} hours):{" "}
                {formatCalcNumber(row.remainingPercent, 3)}% left
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        aria-labelledby="hl-formula-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Formulas</p>
          <h2 id="hl-formula-heading" className="heading-section mt-1.5">
            How the maths works
          </h2>
        </div>
        <div className="card-surface overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14.5px]">
            <thead>
              <tr className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                <th scope="col" className="px-4 py-3 font-medium">
                  Output
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Formula
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-ink">
                  Fraction left
                </th>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  0.5 ^ (time since the dose ÷ half-life)
                </td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-ink">
                  Amount left
                </th>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  Starting amount × fraction left
                </td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-ink">
                  Time to a share cleared
                </th>
                <td className="px-4 py-3 font-mono text-[13.5px] text-ink-2">
                  Half-life × log2(100 ÷ percent still left)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section
        aria-labelledby="hl-limits-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Scope and boundaries</p>
          <h2 id="hl-limits-heading" className="heading-section mt-1.5">
            Assumptions and limits
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-6">
          <ul className="prose-measure list-disc space-y-2.5 pl-5 text-[15px] leading-[1.62] text-body marker:text-primary">
            <li>
              Elimination is treated as steady and first-order. Absorption from
              the injection site, repeat doses and protein binding are ignored.
            </li>
            <li>
              A half-life is an average from a study group. Kidney or liver
              function, age and the dose studied all move it.
            </li>
            <li>
              Time since the dose can run from zero up to{" "}
              {formatCalcNumber(ELAPSED_MAX_HOURS, 0)} hours. A number outside
              the sensible range is rejected rather than rounded.
            </li>
            <li>
              Units: {Object.values(TIME_UNIT_LABELS).join(", ")}. The tool
              converts everything to hours first and shows the result in the
              largest sensible unit.
            </li>
          </ul>
        </div>
      </section>

      {entries.length > 0 ? (
        <section
          aria-labelledby="hl-cited-heading"
          className="print-hide space-y-4"
        >
          <div>
            <p className="eyebrow">Sources</p>
            <h2 id="hl-cited-heading" className="heading-section mt-1.5">
              Half-lives with a named source
            </h2>
            <p className="sub mt-2 prose-measure">
              Each figure below is stored with the citation it came from. Open
              the profile for the full context.
            </p>
          </div>
          <div className="card-surface overflow-x-auto">
            <table className="w-full border-collapse text-left text-[14.5px]">
              <thead>
                <tr className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Peptide
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Half-life
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Source
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {entries.map((entry) => {
                  const best = bestTimeUnit(entry.data.hours);
                  const href =
                    entry.data.sourceUrl ??
                    (entry.data.pmid
                      ? `https://pubmed.ncbi.nlm.nih.gov/${entry.data.pmid}/`
                      : entry.data.doi
                        ? `https://doi.org/${entry.data.doi}`
                        : null);
                  return (
                    <tr key={entry.slug}>
                      <th scope="row" className="px-4 py-3.5 align-top">
                        <Link
                          href={`/peptides/${entry.slug}`}
                          prefetch={false}
                          className="font-medium text-ink hover:text-primary"
                        >
                          {entry.name}
                        </Link>
                        <span className="mt-1 block">
                          <LegalStatusBadge status={entry.legalStatus} size="sm" />
                        </span>
                      </th>
                      <td className="px-4 py-3.5 align-top font-mono text-[13.5px] text-ink-2 tabular-nums whitespace-nowrap">
                        {formatCalcNumber(best.value, 3)}{" "}
                        {TIME_UNIT_LABELS[best.unit]}
                      </td>
                      <td className="px-4 py-3.5 align-top text-[14px] text-body">
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                          >
                            <span>{entry.data.citation}</span>
                            <ExternalLink
                              className="h-3 w-3 shrink-0 self-center"
                              aria-hidden="true"
                            />
                          </a>
                        ) : (
                          entry.data.citation
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="hl-faq-heading" className="print-hide space-y-3">
        <div>
          <p className="eyebrow">Common questions</p>
          <h2 id="hl-faq-heading" className="heading-section mt-1.5">
            Half-life calculator FAQ
          </h2>
        </div>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>

      <ToolCrossLinks current="half-life" />
    </PageShell>
  );
}
