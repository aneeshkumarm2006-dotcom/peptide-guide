import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Check,
  Clock,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Syringe,
} from "lucide-react";
import { HomeNewsletterCta } from "@/components/newsletter/home-newsletter-cta";
import { ChainBuilder } from "@/components/site/chain-builder";
import { FaqAccordion, type FaqItem } from "@/components/site/faq-accordion";
import {
  LegalStatusBadge,
  type LegalStatus,
} from "@/components/site/legal-status-badge";
import { PeptideCard } from "@/components/site/peptide-card";
import { SearchCombobox } from "@/components/site/search-combobox";
import { SiteImage } from "@/components/site/site-image";
import { SourceMarquee } from "@/components/site/source-marquee";
import {
  formatDisplayDate,
  formatUpdatedLabel,
  getPopularPeptides,
  getPublishedComparisons,
  getPublishedGoals,
  getPublishedPeople,
  getPublishedPosts,
  getSiteStats,
} from "@/lib/data/index";
import { LEGAL_STATUSES } from "@/lib/schemas/index";
import { SITE_NAME, absoluteUrl } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} — Evidence, Legal Status & Dosing Maths`,
  },
  description:
    "Plain-language peptide reference: A–D evidence grades, primary-source legal status, and browser-only dosing maths. No sellers, no clinics, no commissions.",
  alternates: {
    canonical: absoluteUrl("/"),
  },
};

const STATUS_GLANCE_NOTES: Readonly<Record<LegalStatus, string>> = {
  approved: "Marketing approval granted for defined clinical indications.",
  compoundable:
    "Eligible for patient-specific prescription compounding under statutory rules.",
  "research-only":
    "Not approved for human use; sold outside regulated clinical supply chains.",
  restricted:
    "Placed on compounding safety-risk lists or subject to active restriction notices.",
};

const HOME_FAQS: readonly FaqItem[] = [
  {
    question: "Is a peptide the same as a protein?",
    answer:
      "Both are chains of amino acids joined by peptide bonds. Peptides are the shorter chains, usually up to about 50 amino acids, though the exact cut-off differs between textbooks and regulators.",
  },
  {
    question: "Are peptides legal?",
    answer:
      "It depends on the compound and on how it is supplied. Approved peptide medicines are dispensed on prescription, some discontinued medicines remain eligible for patient-specific compounding, and many advertised vials are unapproved research chemicals. Rules change and differ between places, and none of this is legal advice.",
  },
  {
    question: "What do the four legal-status badges mean?",
    answer:
      "Approved means a regulator has authorised the medicine for a defined medical use. Compoundable means the substance is eligible for patient-specific prescription compounding. Research only means it is not approved and has no cleared route to human use. Restricted means it sits on a regulator's compounding safety-risk list or is covered by a restriction notice.",
  },
  {
    question: "What do evidence grades A to D mean?",
    answer:
      "A grade shows how strong the human evidence is for a compound's main studied use. Grade A is an approved prescription medicine, or an unapproved compound backed by at least two agreeing phase 3 randomised trials. Grade B is consistent human trial results with fewer than two phase 3 trials. Grade C is small pilot studies, mixed results or strong animal work. Grade D is animal or laboratory data only. A grade is not a safety rating.",
  },
  {
    question: "What does \"research use only\" mean on a vial label?",
    answer:
      "It is the seller's own statement that the product is meant for laboratory work, not for people. It is not a quality grade or a licence, and such products skip the checks that apply to medicines: sterility, bacterial endotoxin limits, confirmed identity and accurate fill weight.",
  },
  {
    question: "Are peptides safe, and which side effects should I watch for?",
    answer:
      "It depends on the compound. Approved medicines have the best record, and for the GLP-1 drugs the common side effects are nausea, vomiting, diarrhoea and constipation. Research compounds usually rest on case reports, small trials and animal work, and missing reports are not the same as safety. Swelling of the face or throat, trouble breathing or severe abdominal pain that will not ease need urgent medical help.",
  },
  {
    question: "Do your calculators give dosing advice?",
    answer:
      "No. Maths, not prescriptions. The calculators turn vial strength, water volume and a target amount into concentration and syringe units, and they run in your browser. They never suggest a dose, a schedule or a stack, and we do not store what you enter.",
  },
  {
    question: "Does My Peptide Guide sell peptides or recommend clinics?",
    answer:
      "No. Davnoot runs the site as an information-only reference. We sell nothing, list no sellers, clinics or pharmacies, carry no affiliate links and take no commissions. Outbound links go to primary sources.",
  },
  {
    question: "Are health pages medically reviewed?",
    answer:
      "Not yet. Pages are written from primary trials, prescribing labels and regulator notices, but we have not appointed a medical reviewer. Each health page shows a \"Medical review pending\" note and makes no claim of review. When a licensed clinician signs a page, their name and review date will appear on it.",
  },
];

export default async function HomePage() {
  const [
    popularPeptides,
    goals,
    comparisons,
    reviewers,
    latestGuides,
    latestNews,
    stats,
  ] = await Promise.all([
    getPopularPeptides(8),
    getPublishedGoals(),
    getPublishedComparisons(6),
    getPublishedPeople("reviewer"),
    getPublishedPosts("guide", 3),
    getPublishedPosts("news", 3),
    getSiteStats(),
  ]);

  const visibleGoals = goals.slice(0, 11);
  const trackerUpdatedLabel = formatUpdatedLabel(
    stats.latestRegulatoryCheckedDate ?? stats.latestUpdatedAt,
  );
  const trackedRegulatoryCount = Object.values(stats.legalStatusCounts).reduce(
    (sum, n) => sum + n,
    0,
  );

  const popularGridCols =
    popularPeptides.length <= 6 && popularPeptides.length % 3 === 0
      ? "sm:grid-cols-2 lg:grid-cols-3"
      : "sm:grid-cols-2 lg:grid-cols-4";

  const tools = [
    {
      index: "01",
      title: "Reconstitution calculator",
      description:
        "Convert vial mg, water mL, and target dose into syringe units, concentration, and doses per vial.",
      meta: "Free entry · Blend mode · U-100 / U-50 / U-30",
      href: "/tools/reconstitution-calculator",
      Icon: Calculator,
    },
    {
      index: "02",
      title: "Dose-to-units calculator",
      description:
        "Find syringe markings from a known solution strength, with warnings under 2 units or over capacity.",
      meta: "Error-prevention checks · Browser only",
      href: "/tools/dose-calculator",
      Icon: Syringe,
    },
    {
      index: "03",
      title: "Unit converter",
      description:
        "Convert mcg, mg, and IU using cited biological reference factors where IU applies.",
      meta: "mcg ↔ mg ↔ IU · Cited standards",
      href: "/tools/unit-converter",
      Icon: Scale,
    },
    {
      index: "04",
      title: "Legal-status tracker",
      description:
        "Filter compounds by approval status, compounding rules, WADA status, and dated source changes.",
      meta:
        trackedRegulatoryCount > 0
          ? `${trackedRegulatoryCount} tracked ${trackedRegulatoryCount === 1 ? "compound" : "compounds"}`
          : "Primary records · Dated change log",
      href: "/tools/legal-status",
      Icon: ShieldCheck,
    },
  ] as const;

  return (
    <div>
      {/* 1. HERO (plain, with keyboard-accessible search combobox + SourceMarquee) */}
      <section className="pt-11 pb-10 sm:pt-20 sm:pb-14">
        <div className="wrap text-center">
          <p className="eyebrow-line">The plain-language peptide reference</p>
          <h1 className="heading-hero mt-6">Peptides, explained.</h1>
          <p className="lede mx-auto mt-5 max-w-[46ch] text-balance">
            Evidence grades, legal status, and dosing maths traced to primary
            sources. No sellers, no clinics, no commissions.
          </p>

          <div className="mx-auto mt-8 max-w-[580px]">
            <SearchCombobox id="hero-search" />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link href="/peptides" className="btn btn-dark">
              Browse peptides
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/tools/reconstitution-calculator"
              className="btn btn-light"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              Peptide calculator
            </Link>
          </div>
        </div>

        <div className="wrap mt-14 sm:mt-20">
          <SourceMarquee />
        </div>
      </section>

      {/* 2. POPULAR PEPTIDES (up to 8; renders only what exists in DB) */}
      {popularPeptides.length > 0 ? (
        <section
          aria-labelledby="popular-peptides-heading"
          className="sec-tight"
        >
          <div className="wrap">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="eyebrow">Peptide index</p>
                <h2
                  id="popular-peptides-heading"
                  className="heading-section mt-2.5"
                >
                  Popular peptides
                </h2>
                <p className="sub mt-2.5 max-w-[54ch]">
                  Plain-English profiles with A–D evidence grades, primary-source
                  legal status, and clear labelling for non-peptide compounds.
                </p>
              </div>
              <Link href="/peptides" className="btn btn-light btn-sm shrink-0">
                Browse all {stats.totalPeptides}{" "}
                {stats.totalPeptides === 1 ? "compound" : "compounds"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div
              className={cn(
                "mt-8 grid grid-cols-1 gap-4 sm:gap-5",
                popularGridCols,
              )}
            >
              {popularPeptides.map((peptide) => (
                <PeptideCard
                  key={peptide.id}
                  name={peptide.name}
                  slug={peptide.slug}
                  category={peptide.category}
                  summary={peptide.summary}
                  legalStatus={peptide.legalStatus}
                  evidenceGrade={peptide.evidenceGrade}
                  isPeptide={peptide.isPeptide}
                  route={peptide.routes[0]}
                  halfLife={peptide.halfLife}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. BROWSE BY GOAL (up to 11, computed peptide counts from DB) */}
      {visibleGoals.length > 0 ? (
        <section aria-labelledby="goals-heading" className="sec-tight">
          <div className="wrap">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="eyebrow">Browse by goal</p>
                <h2 id="goals-heading" className="heading-section mt-2.5">
                  Start with the goal you are checking
                </h2>
                <p className="sub mt-2.5 max-w-[54ch]">
                  Each goal hub compares relevant compounds with approved
                  medicines listed first and research compounds separated
                  clearly.
                </p>
              </div>
              <Link
                href="/goals"
                prefetch={false}
                className="btn btn-light btn-sm shrink-0"
              >
                All goals
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {visibleGoals.length === 1 ? (
              <div className="mt-7">
                {visibleGoals.map((goal) => {
                  const count =
                    stats.peptideCountsByGoal[goal.slug] ?? goal.peptideCount;
                  return (
                    <Link
                      key={goal.id}
                      href={`/goals/${goal.slug}`}
                      prefetch={false}
                      className="group card-interactive flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7"
                    >
                      <div className="space-y-2 max-w-[64ch]">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="font-serif text-[25px] font-normal leading-[1.18] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                            {goal.name}
                          </h3>
                          <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-2.5 py-0.5 font-mono text-[12px] text-eyebrow tabular-nums">
                            {count} {count === 1 ? "peptide" : "peptides"}
                          </span>
                        </div>
                        <p className="text-[15px] leading-[1.58] text-body">
                          {goal.intro}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[14.5px] font-medium text-primary">
                        Open goal hub
                        <ArrowRight
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleGoals.map((goal) => {
                  const count =
                    stats.peptideCountsByGoal[goal.slug] ?? goal.peptideCount;
                  return (
                    <Link
                      key={goal.id}
                      href={`/goals/${goal.slug}`}
                      prefetch={false}
                      className="group card-interactive flex flex-col justify-between p-5 sm:p-6"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                            {goal.name}
                          </h3>
                          <span className="shrink-0 rounded-full border border-border bg-paper-2 px-2.5 py-0.5 font-mono text-[12px] text-eyebrow tabular-nums">
                            {count} {count === 1 ? "peptide" : "peptides"}
                          </span>
                        </div>
                        <p className="mt-2.5 text-[14.5px] leading-[1.55] text-body">
                          {goal.intro}
                        </p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 border-t border-border-subtle pt-3 text-[13.5px] font-medium text-primary">
                        Explore goal
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* 4. TOOLS STRIP */}
      <section aria-labelledby="tools-strip-heading" className="sec-tight">
        <div className="wrap">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="eyebrow">Reference instruments</p>
              <h2 id="tools-strip-heading" className="heading-section mt-2.5">
                Maths, not prescriptions.
              </h2>
              <p className="sub mt-2.5 max-w-[56ch]">
                Browser-only dosing calculators and a live regulatory table.
                Every calculation stays on your device; nothing is stored or
                sent.
              </p>
            </div>
            <Link href="/tools" className="btn btn-light btn-sm shrink-0">
              All tools
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-7 card-surface overflow-hidden">
            <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x">
              {tools.map(({ index, title, description, meta, href, Icon }, i) => (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "group flex flex-col justify-between p-5 sm:p-6 transition-colors hover:bg-paper-2",
                    i >= 2 && "md:border-t md:border-border lg:border-t-0",
                    i % 2 === 1 && "md:border-l md:border-border lg:border-l-0",
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-medium tracking-[0.12em] text-primary">
                        {index}
                      </span>
                      <Icon
                        className="h-4.5 w-4.5 text-eyebrow transition-colors group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="mt-3.5 font-serif text-[21px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                      {title}
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-[1.55] text-body">
                      {description}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2 border-t border-border-subtle pt-3">
                    <p className="font-mono text-[11.5px] text-eyebrow">
                      {meta}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                      Open tool
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. LEGAL STATUS AT A GLANCE (computed counts + Updated {date} + V3 rule cards) */}
      <section aria-labelledby="legal-glance-heading" className="sec-tight">
        <div className="wrap">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="eyebrow">Know the rules</p>
              <h2 id="legal-glance-heading" className="heading-section mt-2.5">
                Legal status at a glance
              </h2>
              <p className="sub mt-2.5 max-w-[56ch]">
                What is approved, what can be compounded on prescription, and
                where safety-risk notices apply. Every status links to a primary
                record.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {trackerUpdatedLabel ? (
                <span
                  data-testid="home-legal-updated"
                  className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[12px] text-eyebrow"
                >
                  {trackerUpdatedLabel}
                </span>
              ) : null}
              <Link
                href="/tools/legal-status"
                className="btn btn-dark btn-sm"
              >
                Open tracker
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Computed D7 status totals */}
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {LEGAL_STATUSES.map((status) => (
              <Link
                key={status}
                href="/tools/legal-status"
                data-home-status-count={status}
                className="card-interactive flex flex-col justify-between gap-2.5 p-4 sm:p-5"
              >
                <div>
                  <LegalStatusBadge status={status} size="sm" />
                </div>
                <div>
                  <p className="font-mono text-[32px] font-medium leading-none text-ink tabular-nums">
                    {stats.legalStatusCounts[status]}
                  </p>
                  <p className="mt-2 text-[13px] leading-[1.48] text-eyebrow">
                    {STATUS_GLANCE_NOTES[status]}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          {/* Two V3-style rule cards (D7 + D9 wording) */}
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <article className="rounded-[24px] border border-border bg-card p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <ShieldCheck
                  className="h-5 w-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <h3 className="font-sans text-[20px] font-medium leading-[1.25] text-ink">
                  Approved &amp; compoundable pathways
                </h3>
              </div>
              <ul className="mt-5 space-y-3 text-[15px] leading-[1.55] text-ink-2">
                <li className="flex items-start gap-3">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Approved peptide medicines are prescription-only and tested
                    in people for defined medical indications.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Compounded preparations (503A or 503B) are not evaluated by
                    regulators in the same way as commercial approved drugs.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Confirm prescribing and dispensing status with a licensed
                    pharmacist or clinician before acting on any label.
                  </span>
                </li>
              </ul>
            </article>

            <article className="rounded-[24px] border border-border bg-card p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <ShieldAlert
                  className="h-5 w-5 shrink-0 text-status-research-fg"
                  aria-hidden="true"
                />
                <h3 className="font-sans text-[20px] font-medium leading-[1.25] text-ink">
                  Spotting unsafe products
                </h3>
              </div>
              <ul className="mt-5 space-y-3 text-[15px] leading-[1.55] text-ink-2">
                <li className="flex items-start gap-3">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-status-research-fg"
                    aria-hidden="true"
                  />
                  <span>
                    &ldquo;Research use only&rdquo; means the substance is not
                    intended or reviewed for human administration.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-status-research-fg"
                    aria-hidden="true"
                  />
                  <span>
                    Unregulated vials bypass batch inspection for sterility,
                    endotoxins, salt form, and accurate peptide fill weight.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-status-research-fg"
                    aria-hidden="true"
                  />
                  <span>
                    We never give buying advice or name sellers. Check the
                    tracker&apos;s change log for primary safety notices.
                  </span>
                </li>
              </ul>
            </article>
          </div>

          <p className="mt-4 text-center text-[13px] text-eyebrow">
            Rules change and details differ by product. General educational
            information only, not legal or medical advice.
          </p>
        </div>
      </section>

      {/* 6. "FROM CHAIN TO CELL" EXPLAINER (V3 interactive ChainBuilder, D11-clean) */}
      <section aria-labelledby="chain-heading" className="sec-tight">
        <div className="wrap">
          <div className="mx-auto max-w-[680px] text-center">
            <p className="eyebrow">How peptides work</p>
            <h2 id="chain-heading" className="heading-section mt-2.5">
              A peptide, from chain to cell.
            </h2>
            <p className="sub mt-2.5">
              Drag the chain length slider, test real examples, or watch how a
              peptide docks onto a cell-surface receptor.
            </p>
          </div>

          <ChainBuilder className="mt-8" />

          <div className="mt-7 text-center">
            <Link
              href="/glossary"
              prefetch={false}
              className="btn btn-light btn-sm"
            >
              Browse the glossary
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. POPULAR COMPARISONS (up to 6; hidden when 0 published comparisons exist) */}
      {comparisons.length > 0 ? (
        <section aria-labelledby="comparisons-heading" className="sec-tight">
          <div className="wrap">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="eyebrow">Side-by-side analysis</p>
                <h2
                  id="comparisons-heading"
                  className="heading-section mt-2.5"
                >
                  Popular comparisons
                </h2>
                <p className="sub mt-2.5 max-w-[54ch]">
                  Direct answers up front, followed by mechanism, evidence
                  grade, legal status, and study-dose comparisons.
                </p>
              </div>
              <Link
                href="/compare"
                prefetch={false}
                className="btn btn-light btn-sm shrink-0"
              >
                All comparisons
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {comparisons.map((item) => (
                <Link
                  key={item.id}
                  href={`/compare/${item.slug}`}
                  prefetch={false}
                  className="group card-interactive flex flex-col justify-between p-5 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <LegalStatusBadge
                        status={item.peptideA.legalStatus}
                        size="sm"
                      />
                      <span className="font-mono text-[11.5px] text-eyebrow">
                        vs
                      </span>
                      <LegalStatusBadge
                        status={item.peptideB.legalStatus}
                        size="sm"
                      />
                    </div>
                    <h3 className="mt-3 font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-[1.55] text-body">
                      {item.verdictSummary}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 border-t border-border-subtle pt-3 text-[13.5px] font-medium text-primary">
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
        </section>
      ) : null}

      {/* 8. OUR STANDARDS (D2 honest review status — zero invented reviewers/photos) */}
      <section aria-labelledby="standards-heading" className="sec-tight">
        <div className="wrap">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-12">
            <div>
              <p className="eyebrow">Our standards</p>
              <h2 id="standards-heading" className="heading-section mt-2.5">
                Built to be straight with you.
              </h2>
              <p className="sub mt-3 prose-measure">
                {SITE_NAME} is operated by Davnoot as an information-only
                reference. We do not sell peptides, list sellers, clinics, or
                pharmacies, or take referral commissions.
              </p>

              <ul className="mt-7 space-y-5">
                <li className="grid grid-cols-[24px_minmax(0,1fr)] items-start gap-3.5">
                  <Check
                    className="mt-1 h-5 w-5 text-status-approved-fg"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[17px] font-medium text-ink">
                      Primary sources only
                    </p>
                    <p className="mt-1 text-[15px] leading-[1.58] text-body">
                      Every evidence grade, study row, and status badge links
                      directly to peer-reviewed trials, prescribing labels, or
                      published regulatory notices. Never vendor pages or social
                      posts.
                    </p>
                  </div>
                </li>

                <li className="grid grid-cols-[24px_minmax(0,1fr)] items-start gap-3.5">
                  <Check
                    className="mt-1 h-5 w-5 text-status-approved-fg"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[17px] font-medium text-ink">
                      Maths, not prescriptions
                    </p>
                    <p className="mt-1 text-[15px] leading-[1.58] text-body">
                      Approved medicines list prescribing label doses; research
                      compounds list cited study doses clearly separated from
                      recommendations. Calculators do arithmetic only.
                    </p>
                  </div>
                </li>

                <li className="grid grid-cols-[24px_minmax(0,1fr)] items-start gap-3.5">
                  <Check
                    className="mt-1 h-5 w-5 text-status-approved-fg"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[17px] font-medium text-ink">
                      Dated checks and public corrections
                    </p>
                    <p className="mt-1 text-[15px] leading-[1.58] text-body">
                      Regulatory checks and price ranges show the date they were
                      verified. Every page includes a &ldquo;Report an
                      error&rdquo; link, and logged fixes appear on our
                      corrections page.
                    </p>
                  </div>
                </li>
              </ul>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/methodology"
                  prefetch={false}
                  className="btn btn-dark btn-sm"
                >
                  Read our methodology
                </Link>
                <Link
                  href="/editorial-policy"
                  prefetch={false}
                  className="btn btn-light btn-sm"
                >
                  Editorial policy
                </Link>
              </div>
            </div>

            {/* Right panel: real reviewers when linked, otherwise honest D2 review-process card */}
            <aside
              aria-label="Clinical review process"
              className="rounded-[24px] border border-border bg-card p-6 sm:p-7 space-y-5"
            >
              {reviewers.length > 0 ? (
                <div className="space-y-4">
                  <div>
                    <p className="eyebrow text-primary">Clinical reviewers</p>
                    <h3 className="mt-2 font-serif text-[23px] font-normal leading-[1.2] text-ink">
                      Named clinical review
                    </h3>
                  </div>

                  <ul className="divide-y divide-border-subtle">
                    {reviewers.map((person) => (
                      <li key={person.id} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                        {person.photo ? (
                          <SiteImage
                            src={person.photo.publicId}
                            alt={person.photo.alt}
                            width={48}
                            height={48}
                            className="h-12 w-12 shrink-0 rounded-full border border-border object-cover"
                          />
                        ) : null}
                        <div className="min-w-0">
                          <Link
                            href={`/reviewers/${person.slug}`}
                            prefetch={false}
                            className="font-medium text-ink hover:text-primary hover:underline underline-offset-3"
                          >
                            {person.name}
                            {person.credentials
                              ? `, ${person.credentials}`
                              : ""}
                          </Link>
                          {person.jobTitle ? (
                            <p className="text-[13.5px] text-eyebrow">
                              {person.jobTitle}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-2xl border border-border bg-paper-2 p-4">
                    <Clock
                      className="mt-0.5 h-4.5 w-4.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="text-[14.5px] font-semibold text-ink">
                        No medical reviewer yet
                      </p>
                      <p className="text-[13.5px] leading-[1.55] text-body">
                        No licensed clinician (MD, PharmD, or NP) has been
                        linked to review health pages, so we do not claim
                        clinical sign-off. Until one is, health pages display a
                        neutral &ldquo;Medical review pending&rdquo; notice.
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="eyebrow">How review works</p>
                    <ol className="mt-3 space-y-2.5 text-[14.5px] leading-[1.55] text-ink-2">
                      <li className="flex items-start gap-2.5">
                        <span className="font-mono text-[12px] font-medium text-primary pt-0.5">
                          01
                        </span>
                        <span>
                          Drafted directly from PubMed trials, drug labels, and
                          published regulatory notices.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="font-mono text-[12px] font-medium text-primary pt-0.5">
                          02
                        </span>
                        <span>
                          Every PMID, DOI, and regulatory URL is checked against
                          its primary record before publishing.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="font-mono text-[12px] font-medium text-primary pt-0.5">
                          03
                        </span>
                        <span>
                          A named, licence-verified clinician signs off health
                          pages and records the review date.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="font-mono text-[12px] font-medium text-primary pt-0.5">
                          04
                        </span>
                        <span>
                          Health pages are scheduled for re-review every 6
                          months, or within 7 days of a regulatory change.
                        </span>
                      </li>
                    </ol>
                  </div>
                </div>
              )}

              <dl className="divide-y divide-border-subtle border-t border-border pt-1 text-[14.5px]">
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-eyebrow">Evidence scale</dt>
                  <dd className="font-serif text-[18px] text-ink">
                    Grades A–D
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-eyebrow">Sources cited</dt>
                  <dd className="font-serif text-[18px] text-ink">
                    Primary only
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-eyebrow">Re-review cycle</dt>
                  <dd className="font-serif text-[18px] text-ink">
                    Every 6 months
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5 pb-0">
                  <dt className="text-eyebrow">Sellers we link to</dt>
                  <dd className="font-serif text-[18px] text-ink">None</dd>
                </div>
              </dl>
            </aside>
          </div>
        </div>
      </section>

      {/* 9. LATEST GUIDES & NEWS (up to 3 each; renders only what exists in DB) */}
      {latestGuides.length > 0 || latestNews.length > 0 ? (
        <section aria-labelledby="guides-news-heading" className="sec-tight">
          <div className="wrap space-y-10">
            {latestGuides.length > 0 ? (
              <div>
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <p className="eyebrow">Learn</p>
                    <h2
                      id="guides-news-heading"
                      className="heading-section mt-2.5"
                    >
                      Latest guides
                    </h2>
                    <p className="sub mt-2.5 max-w-[54ch]">
                      Evergreen explainers written in plain English and updated
                      when evidence or rules shift.
                    </p>
                  </div>
                  <Link
                    href="/guides"
                    prefetch={false}
                    className="btn btn-light btn-sm shrink-0"
                  >
                    View all guides
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                <div
                  className={cn(
                    "mt-7 grid grid-cols-1 gap-5",
                    latestGuides.length === 2 && "md:grid-cols-2",
                    latestGuides.length >= 3 && "md:grid-cols-3",
                  )}
                >
                  {latestGuides.map((post) => (
                    <Link
                      key={post.id}
                      href={`/guides/${post.slug}`}
                      prefetch={false}
                      className={cn(
                        "group card-interactive overflow-hidden flex flex-col",
                        latestGuides.length === 1 &&
                          "md:grid md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]",
                      )}
                    >
                      {post.coverImage ? (
                        <div
                          className={cn(
                            "flex items-center justify-center border-border-subtle bg-paper-2 p-5",
                            latestGuides.length === 1
                              ? "border-b md:border-b-0 md:border-r"
                              : "border-b",
                          )}
                        >
                          <SiteImage
                            src={post.coverImage.publicId}
                            alt={post.coverImage.alt}
                            width={post.coverImage.width ?? 720}
                            height={post.coverImage.height ?? 220}
                            className="h-auto w-full rounded-lg"
                          />
                        </div>
                      ) : null}

                      <div className="flex flex-1 flex-col justify-between p-6">
                        <div>
                          <div className="flex items-center justify-between gap-3 font-mono text-[12px] uppercase tracking-[0.1em] text-eyebrow">
                            <span>Guide</span>
                            <span>{post.readingTimeMinutes} min read</span>
                          </div>
                          <h3 className="mt-3 font-serif text-[24px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                            {post.title}
                          </h3>
                          <p className="mt-2.5 text-[15px] leading-[1.58] text-body">
                            {post.dek}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border-subtle pt-3.5 text-[14px]">
                          {post.publishedAt ? (
                            <span className="font-mono text-[12px] text-eyebrow">
                              {formatDisplayDate(post.publishedAt)}
                            </span>
                          ) : (
                            <span />
                          )}
                          <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                            Read guide
                            <ArrowRight
                              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            {latestNews.length > 0 ? (
              <div>
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <p className="eyebrow">Regulatory &amp; research updates</p>
                    <h3
                      id={
                        latestGuides.length === 0
                          ? "guides-news-heading"
                          : "latest-news-heading"
                      }
                      className="heading-sub mt-2"
                    >
                      Latest news
                    </h3>
                  </div>
                  <Link
                    href="/news"
                    prefetch={false}
                    className="btn btn-light btn-sm shrink-0"
                  >
                    All news
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                  {latestNews.map((post) => (
                    <Link
                      key={post.id}
                      href={`/news/${post.slug}`}
                      prefetch={false}
                      className="group card-interactive flex flex-col justify-between p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 font-mono text-[11.5px] uppercase tracking-[0.1em] text-eyebrow">
                          <span>Update</span>
                          {post.publishedAt ? (
                            <span>{formatDisplayDate(post.publishedAt)}</span>
                          ) : null}
                        </div>
                        <h4 className="mt-2.5 font-serif text-[20px] font-normal leading-[1.22] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                          {post.title}
                        </h4>
                        <p className="mt-2 text-[14.5px] leading-[1.55] text-body">
                          {post.dek}
                        </p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-primary">
                        Read update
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
          </div>
        </section>
      ) : null}

      {/* 10. FAQ (V3 2-column split, 9 questions) */}
      <section aria-labelledby="home-faq-heading" className="sec-tight">
        <div className="wrap">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="eyebrow">Quick answers</p>
              <h2 id="home-faq-heading" className="heading-section mt-2.5">
                Questions people ask first.
              </h2>
              <p className="sub mt-3 max-w-[30ch]">
                Short answers here, deeper references inside every profile and
                methodology page.
              </p>
              <div className="mt-6">
                <Link
                  href="/faq"
                  prefetch={false}
                  className="btn btn-light btn-sm"
                >
                  All FAQs
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <FaqAccordion items={HOME_FAQS} defaultOpenFirst />
          </div>
        </div>
      </section>

      {/* 11. NEWSLETTER CTA (V3 calm monthly CTA surface, D5) */}
      <section aria-label="Monthly brief newsletter" className="sec-tight pb-2">
        <div className="wrap">
          <HomeNewsletterCta />
        </div>
      </section>
    </div>
  );
}
