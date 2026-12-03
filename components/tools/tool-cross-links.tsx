import Link from "next/link";
import { ArrowRight } from "lucide-react";

export type ToolKey =
  | "reconstitution"
  | "dose"
  | "converter"
  | "legal-status"
  | "half-life"
  | "shelf-life"
  | "chart";

interface ToolLinkCard {
  key: ToolKey;
  eyebrow: string;
  title: string;
  description: string;
  href: string;
}

const ALL_TOOLS: readonly ToolLinkCard[] = [
  {
    key: "reconstitution",
    eyebrow: "Vial to syringe",
    title: "Reconstitution calculator",
    description:
      "Convert vial strength, water volume, and target dose into syringe units, concentration, doses, and days per vial. Includes 2–4 peptide blend mode.",
    href: "/tools/reconstitution-calculator",
  },
  {
    key: "dose",
    eyebrow: "Known concentration",
    title: "Dose-to-units calculator",
    description:
      "Calculate syringe units directly from a labelled solution strength, with warnings under 2 units or above barrel capacity.",
    href: "/tools/dose-calculator",
  },
  {
    key: "converter",
    eyebrow: "mcg · mg · IU",
    title: "Unit converter",
    description:
      "Convert between mcg, mg, and IU using cited WHO/NIBSC factors for HGH and human insulin, with clear notes where IU does not apply.",
    href: "/tools/unit-converter",
  },
  {
    key: "legal-status",
    eyebrow: "Regulatory reference",
    title: "Legal-status tracker",
    description:
      "Filterable table of regulatory status, compounding eligibility, prescription requirements, WADA status, and a dated change log.",
    href: "/tools/legal-status",
  },
  {
    key: "half-life",
    eyebrow: "Time and clearance",
    title: "Half-life calculator",
    description:
      "See how much of a dose is left after a set time, from a cited half-life or your own figure.",
    href: "/tools/half-life-calculator",
  },
  {
    key: "shelf-life",
    eyebrow: "After mixing",
    title: "Shelf-life calculator",
    description:
      "Count the days left inside a cited storage limit once a vial is mixed.",
    href: "/tools/shelf-life-calculator",
  },
  {
    key: "chart",
    eyebrow: "Printable table",
    title: "Reconstitution chart",
    description:
      "Syringe units per dose for common vial sizes and water volumes, ready to print.",
    href: "/tools/reconstitution-chart",
  },
];

export function ToolCrossLinks({
  current,
  heading = "Other tools",
}: {
  current: ToolKey;
  heading?: string;
}) {
  const others = ALL_TOOLS.filter((tool) => tool.key !== current);

  return (
    <section
      aria-labelledby="other-tools-heading"
      className="print-hide space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="eyebrow">Reference instruments</p>
          <h2 id="other-tools-heading" className="heading-section mt-1.5">
            {heading}
          </h2>
        </div>
        <Link
          href="/tools"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-primary hover:text-primary-hover"
        >
          <span>All tools</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {others.map((tool) => (
          <Link
            key={tool.key}
            href={tool.href}
            prefetch={false}
            className="card-interactive group flex flex-col justify-between p-5"
          >
            <div>
              <p className="eyebrow text-primary">{tool.eyebrow}</p>
              <h3 className="mt-2 font-serif text-[21px] font-normal leading-[1.2] tracking-[-0.02em] text-ink group-hover:text-primary">
                {tool.title}
              </h3>
              <p className="mt-2 text-[14.5px] leading-[1.55] text-body">
                {tool.description}
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-primary">
              <span>Open tool</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
