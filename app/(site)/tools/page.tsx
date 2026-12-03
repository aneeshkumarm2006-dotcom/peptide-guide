import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  Calculator,
  CalendarClock,
  Clock,
  Lock,
  Scale,
  ShieldCheck,
  Syringe,
  Table,
} from "lucide-react";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import { PageShell } from "@/components/site/page-shell";
import { formatCalcNumber } from "@/components/tools/calc-format";
import {
  calculateReconstitution,
  serializeReconstitutionState,
  toQueryString,
} from "@/lib/calc";
import {
  formatCheckedLabel,
  getPeptideCalculatorPresets,
  getPerVialPages,
  getPublishedBlends,
  getPublishedRegulatoryEntries,
} from "@/lib/data/index";
import { perVialHref } from "@/lib/peptides/per-vial";

export const metadata: Metadata = {
  title: "Peptide Calculators and Tools",
  description:
    "Browser-only peptide reconstitution calculator and chart, dose-to-units calculator, half-life and shelf-life calculators, mcg/mg/IU unit converter, and live legal-status tracker. Maths, not prescriptions.",
};

export default async function ToolsHubPage() {
  const [presets, regulatoryEntries, vialPages, blends] = await Promise.all([
    getPeptideCalculatorPresets(),
    getPublishedRegulatoryEntries(),
    getPerVialPages(),
    getPublishedBlends(),
  ]);

  const trackedCount = regulatoryEntries.length;
  const latestCheckedIso = regulatoryEntries.reduce<string | null>(
    (latest, entry) => {
      if (!latest) return entry.checkedDate;
      return new Date(entry.checkedDate).getTime() > new Date(latest).getTime()
        ? entry.checkedDate
        : latest;
    },
    null,
  );
  const checkedLabel = formatCheckedLabel(latestCheckedIso);

  const tools = [
    {
      eyebrow: "Vial to syringe",
      title: "Reconstitution calculator",
      description:
        "Turn vial strength, diluent volume, and target dose into syringe units, concentration, whole doses per vial, and days per vial. Includes a 2–4 peptide blend mode.",
      meta:
        presets.length > 0
          ? `${presets.length} peptide presets · free entry · U-100 / U-50 / U-30`
          : "Free entry · U-100 / U-50 / U-30",
      href: "/tools/reconstitution-calculator",
      cta: "Open reconstitution calculator",
      Icon: Calculator,
    },
    {
      eyebrow: "Known concentration",
      title: "Dose-to-units calculator",
      description:
        "Start from a known solution strength per millilitre and find the syringe draw in units and mL, with inline warnings under 2 units or above syringe capacity.",
      meta: "Error-prevention checks · U-100 / U-50 / U-30",
      href: "/tools/dose-calculator",
      cta: "Open dose calculator",
      Icon: Syringe,
    },
    {
      eyebrow: "Mass & activity",
      title: "Unit converter (mcg, mg, IU)",
      description:
        "Convert exact mass values between micrograms and milligrams, plus cited WHO/NIBSC IU conversion factors for growth hormone and human insulin.",
      meta: "Cited NIBSC standards · explains where IU does not apply",
      href: "/tools/unit-converter",
      cta: "Open unit converter",
      Icon: Scale,
    },
    {
      eyebrow: "Know the rules",
      title: "Legal-status tracker",
      description:
        "Filterable regulatory reference covering approval status, compounding eligibility, prescription requirements, WADA status, and a dated change log with source links.",
      meta:
        trackedCount > 0
          ? `${trackedCount} tracked compounds${checkedLabel ? ` · ${checkedLabel}` : ""}`
          : "Primary regulatory records · dated change log",
      href: "/tools/legal-status",
      cta: "Open legal-status tracker",
      Icon: ShieldCheck,
    },
    {
      eyebrow: "Printable table",
      title: "Reconstitution chart",
      description:
        "Syringe units for a grid of doses across common vial sizes and water volumes, built from the same maths as the calculator and ready to print.",
      meta: "Plain table · prints on one page",
      href: "/tools/reconstitution-chart",
      cta: "Open reconstitution chart",
      Icon: Table,
    },
    {
      eyebrow: "Time and clearance",
      title: "Half-life calculator",
      description:
        "See how much of a dose is left after a set time, from a half-life with a named source or a figure you enter yourself.",
      meta: "Cited half-lives · free entry",
      href: "/tools/half-life-calculator",
      cta: "Open half-life calculator",
      Icon: Clock,
    },
    {
      eyebrow: "After mixing",
      title: "Shelf-life calculator",
      description:
        "Count the days left inside a cited storage limit once a vial is mixed, with the last usable date when you give the mixing date.",
      meta: "Cited storage limits · free entry",
      href: "/tools/shelf-life-calculator",
      cta: "Open shelf-life calculator",
      Icon: CalendarClock,
    },
    {
      eyebrow: "Draft · needs reviewer check",
      title: "Interaction checker",
      description:
        "Pick two to five peptides and see which pairs have a documented, cited interaction. It says plainly when nothing is documented.",
      meta: "Cited notes only · not reviewed yet",
      href: "/tools/interaction-checker",
      cta: "Open interaction checker",
      Icon: ArrowLeftRight,
    },
  ] as const;

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools" },
      ]}
      eyebrow="Browser-only reference instruments"
      title="Peptide calculators and tools"
      subtitle="Dosing arithmetic and primary-source regulatory tracking in one place. Every calculator runs locally in your browser with nothing stored or sent."
      currentPath="/tools"
    >
      {/* Tool grid */}
      <section aria-label="Available tools" className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {tools.map(({ eyebrow, title, description, meta, href, cta, Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className="card-interactive group flex flex-col justify-between p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="eyebrow text-primary">{eyebrow}</p>
                <Icon
                  className="h-5 w-5 text-primary/80"
                  aria-hidden="true"
                />
              </div>
              <h2 className="mt-3 font-serif text-[26px] font-normal leading-[1.18] tracking-[-0.022em] text-ink group-hover:text-primary">
                {title}
              </h2>
              <p className="mt-2.5 text-[15.5px] leading-[1.6] text-body">
                {description}
              </p>
            </div>

            <div className="mt-5 space-y-3 border-t border-border-subtle pt-4">
              <p className="font-mono text-[12px] text-eyebrow">{meta}</p>
              <span className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-primary">
                <span>{cta}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </div>
          </Link>
        ))}
      </section>

      {/* Maths, not prescriptions note (D8) */}
      <section
        aria-labelledby="maths-not-prescriptions-heading"
        className="card-surface p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <Lock
            className="mt-1 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div className="space-y-2 prose-measure">
            <h2
              id="maths-not-prescriptions-heading"
              className="font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-ink"
            >
              Maths, not prescriptions
            </h2>
            <p className="text-[15px] leading-[1.62] text-body">
              These tools do arithmetic only: given a vial strength, water
              volume, and target amount, they compute concentration and syringe
              markings. They never recommend a dose, a schedule, or a product.
              All calculations run inside your browser; your numbers are held
              only in the page URL when you choose to share a link and are never
              saved on our servers.
            </p>
          </div>
        </div>
      </section>

      {/* Published per-vial pages (only listed when at least one exists) */}
      {vialPages.length > 0 ? (
        <section aria-labelledby="vial-pages-heading" className="space-y-4">
          <div>
            <p className="eyebrow">By vial size</p>
            <h2 id="vial-pages-heading" className="heading-section mt-1.5">
              Reconstitution maths by vial size
            </h2>
            <p className="sub mt-2 prose-measure">
              Each page opens the calculator filled in for one peptide and one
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

      {/* Published blend profiles (only listed when at least one exists) */}
      {blends.length > 0 ? (
        <section aria-labelledby="blend-pages-heading" className="space-y-4">
          <div>
            <p className="eyebrow">Mixed vials</p>
            <h2 id="blend-pages-heading" className="heading-section mt-1.5">
              Blend profiles with the maths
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

      {/* DB-driven per-peptide reconstitution preset links */}
      {presets.length > 0 ? (
        <section aria-labelledby="preset-links-heading" className="space-y-4">
          <div>
            <p className="eyebrow">Quick links from the database</p>
            <h2 id="preset-links-heading" className="heading-section mt-1.5">
              Per-peptide reconstitution presets
            </h2>
            <p className="sub mt-2 prose-measure">
              Each link opens the reconstitution calculator pre-filled with a
              sample vial size and arithmetic example. You can edit any number
              freely once opened.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {presets.map((preset) => {
              const preview = calculateReconstitution({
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
                <Link
                  key={preset.slug}
                  href={`/tools/reconstitution-calculator?${qs}`}
                  prefetch={false}
                  className="card-interactive flex flex-col justify-between p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-serif text-[19px] text-ink">
                        {preset.name}
                      </span>
                      <LegalStatusBadge status={preset.legalStatus} size="sm" />
                    </div>
                    <p className="mt-2 font-mono text-[12.5px] text-eyebrow tabular-nums">
                      {preset.vialMg} mg · {preset.waterMl} mL ·{" "}
                      {preset.targetDoseMcg} mcg
                    </p>
                  </div>
                  <p className="mt-3 border-t border-border-subtle pt-2.5 font-mono text-[13px] font-medium text-primary tabular-nums">
                    → {formatCalcNumber(preview.unitsToDraw, 2)} units (
                    {formatCalcNumber(preview.concentration.mcgPerUnit, 2)}{" "}
                    mcg/u)
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </PageShell>
  );
}
