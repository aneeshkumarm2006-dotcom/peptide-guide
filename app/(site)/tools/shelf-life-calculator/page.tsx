import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { FaqAccordion, type FaqItem } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import {
  formatCalcNumber,
  formatIsoDate,
} from "@/components/tools/calc-format";
import { ShelfLifeCalculator } from "@/components/tools/shelf-life-calculator";
import { ToolCrossLinks } from "@/components/tools/tool-cross-links";
import {
  MAX_DAYS_SINCE_MIXING,
  SHELF_LIFE_LIMITS,
  calculateShelfLife,
  lastUsableDate,
} from "@/lib/calc";
import { getShelfLifeToolEntries } from "@/lib/data/index";

export const metadata: Metadata = {
  title: "Peptide Shelf-Life Calculator After Mixing",
  description:
    "Count the days left inside a cited storage limit once a vial is mixed. Free entry for your own limit, with the source shown for every cited figure. Maths, not prescriptions.",
};

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "Where do the storage limits come from?",
    answer:
      "Each limit is stored with the label or study it came from, and the source is shown next to the result. If a peptide has no cited limit on this site, it does not appear in the list and the tool offers no figure for it.",
  },
  {
    question: "Why does the tool not give a limit for my peptide?",
    answer:
      "Because we have no cited figure for it. A made-up number would look more certain than the evidence is. Use the limit printed on your product label or in a source you trust, and enter it under My own limit.",
  },
  {
    question: "Does the last day count as usable?",
    answer:
      "Yes. The day you mix the vial is day zero. A 28-day limit runs to day 28, and that day still counts as inside the limit. The day after is past it.",
  },
  {
    question: "Does the tool say a vial is safe to use?",
    answer:
      "No. It subtracts days. Heat, light, shaking, contamination and the way a vial was stored all matter, and none of that is in the sum. A vial that looks cloudy or has particles in it is a problem whatever the count says.",
  },
  {
    question: "Is anything I enter stored or sent to a server?",
    answer:
      "No. The arithmetic runs in your browser. Nothing you type is saved or transmitted.",
  },
];

export default async function ShelfLifeCalculatorPage() {
  const entries = await getShelfLifeToolEntries();

  // Worked example, computed through lib/calc.
  const exampleLimitDays = 28;
  const exampleDaysSince = 10;
  const exampleMixedOn = "2026-12-01";
  const example = calculateShelfLife({
    shelfLifeDays: exampleLimitDays,
    daysSinceMixed: exampleDaysSince,
  });
  const exampleUseBy = lastUsableDate(exampleMixedOn, exampleLimitDays);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Shelf-life calculator" },
      ]}
      eyebrow="Maths, not prescriptions"
      title="Peptide shelf-life calculator"
      subtitle="Enter a storage limit and the days since mixing to see how many days are left. Pick a peptide with a cited limit, or type your own."
      currentPath="/tools/shelf-life-calculator"
      printCardMode
    >
      <ShelfLifeCalculator entries={entries} />

      <div className="print-hide">
        <KeyTakeaways
          variant="note"
          eyebrow="Maths, not prescriptions"
          title="Subtraction, not a safety check"
        >
          <p>
            The calculator subtracts days from a limit you can see and check.
            It does not judge whether a vial is safe to use. Follow the storage
            instructions that came with your product.
          </p>
        </KeyTakeaways>
      </div>

      <section
        aria-labelledby="sl-example-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Step by step</p>
          <h2 id="sl-example-heading" className="heading-section mt-1.5">
            Worked example
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-6">
          <p className="prose-measure text-[15px] leading-[1.62] text-body">
            A limit of{" "}
            <span className="font-mono text-ink">{exampleLimitDays} days</span>{" "}
            and a vial mixed{" "}
            <span className="font-mono text-ink">{exampleDaysSince} days</span>{" "}
            ago leaves{" "}
            <strong className="font-mono font-medium text-ink">
              {formatCalcNumber(example.daysLeft, 2)} days
            </strong>
            , with {formatCalcNumber(example.percentUsed, 1)}% of the limit used.
            If the vial was mixed on{" "}
            <span className="font-mono text-ink">
              {formatIsoDate(exampleMixedOn)}
            </span>
            , the last day inside the limit is{" "}
            <span className="font-mono text-ink">
              {formatIsoDate(exampleUseBy)}
            </span>
            .
          </p>
        </div>
      </section>

      <section
        aria-labelledby="sl-limits-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Scope and boundaries</p>
          <h2 id="sl-limits-heading" className="heading-section mt-1.5">
            Assumptions and limits
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-6">
          <ul className="prose-measure list-disc space-y-2.5 pl-5 text-[15px] leading-[1.62] text-body marker:text-primary">
            <li>
              Day zero is the day of mixing. The use-by date is the mixing date
              plus the limit, and that day counts as inside it.
            </li>
            <li>
              A limit applies to the storage condition it was measured in.
              Refrigerated and room-temperature limits differ, so the tool asks
              for the condition when a peptide has more than one.
            </li>
            <li>
              A limit must be between {formatCalcNumber(SHELF_LIFE_LIMITS.min, 0)}{" "}
              and {formatCalcNumber(SHELF_LIFE_LIMITS.max, 0)} days, and days
              since mixing between 0 and{" "}
              {formatCalcNumber(MAX_DAYS_SINCE_MIXING, 0)}. Other values are
              treated as typing slips and rejected.
            </li>
            <li>
              Approved medicines usually arrive ready to use, with an in-use
              window printed on the label. That printed window beats any
              figure here.
            </li>
          </ul>
        </div>
      </section>

      {entries.length > 0 ? (
        <section
          aria-labelledby="sl-cited-heading"
          className="print-hide space-y-4"
        >
          <div>
            <p className="eyebrow">Sources</p>
            <h2 id="sl-cited-heading" className="heading-section mt-1.5">
              Storage limits with a named source
            </h2>
          </div>
          <div className="card-surface overflow-x-auto">
            <table className="w-full border-collapse text-left text-[14.5px]">
              <thead>
                <tr className="border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Peptide
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Condition
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Limit
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Source
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {entries.flatMap((entry) =>
                  entry.limits.map((limit) => {
                    const href =
                      limit.sourceUrl ??
                      (limit.pmid
                        ? `https://pubmed.ncbi.nlm.nih.gov/${limit.pmid}/`
                        : limit.doi
                          ? `https://doi.org/${limit.doi}`
                          : null);
                    return (
                      <tr key={`${entry.slug}-${limit.condition}`}>
                        <th scope="row" className="px-4 py-3.5 align-top">
                          <Link
                            href={`/peptides/${entry.slug}`}
                            prefetch={false}
                            className="font-medium text-ink hover:text-primary"
                          >
                            {entry.name}
                          </Link>
                          <span className="mt-1 block">
                            <LegalStatusBadge
                              status={entry.legalStatus}
                              size="sm"
                            />
                          </span>
                        </th>
                        <td className="px-4 py-3.5 align-top text-body">
                          {limit.condition}
                        </td>
                        <td className="px-4 py-3.5 align-top font-mono text-[13.5px] text-ink-2 tabular-nums whitespace-nowrap">
                          {formatCalcNumber(limit.days, 2)} days
                        </td>
                        <td className="px-4 py-3.5 align-top text-[14px] text-body">
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary-hover hover:underline underline-offset-3"
                            >
                              <span>{limit.citation}</span>
                              <ExternalLink
                                className="h-3 w-3 shrink-0 self-center"
                                aria-hidden="true"
                              />
                            </a>
                          ) : (
                            limit.citation
                          )}
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section
          aria-labelledby="sl-none-heading"
          className="print-hide space-y-3"
        >
          <h2 id="sl-none-heading" className="heading-section">
            No cited storage limits yet
          </h2>
          <p className="prose-measure text-[15px] leading-[1.62] text-body">
            No peptide on this site has a cited storage limit after mixing, so
            the tool gives none. Enter the limit from your product label or a
            source you trust under My own limit.
          </p>
        </section>
      )}

      <section aria-labelledby="sl-faq-heading" className="print-hide space-y-3">
        <div>
          <p className="eyebrow">Common questions</p>
          <h2 id="sl-faq-heading" className="heading-section mt-1.5">
            Shelf-life calculator FAQ
          </h2>
        </div>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>

      <ToolCrossLinks current="shelf-life" />
    </PageShell>
  );
}
