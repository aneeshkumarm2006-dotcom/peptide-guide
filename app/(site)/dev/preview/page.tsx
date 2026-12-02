import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChainBuilder } from "@/components/site/chain-builder";
import {
  ComparisonTable,
  type ComparisonRow,
  type ComparisonSubject,
} from "@/components/site/comparison-table";
import { EvidenceGradeBadge } from "@/components/site/evidence-grade-badge";
import { EvidenceLadder } from "@/components/site/evidence-ladder";
import { FaqAccordion, type FaqItem } from "@/components/site/faq-accordion";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { LegalStatusBadge } from "@/components/site/legal-status-badge";
import {
  LegalTrackerTable,
  type LegalTrackerRow,
} from "@/components/site/legal-tracker-table";
import { PageShell } from "@/components/site/page-shell";
import { PeptideCard } from "@/components/site/peptide-card";
import {
  QuickFactsTable,
  type QuickFactRow,
} from "@/components/site/quick-facts-table";
import {
  ReferencesList,
  type ReferenceItem,
} from "@/components/site/references-list";
import {
  MedicalReviewPending,
  ReviewerBox,
} from "@/components/site/reviewer-box";
import { SourceMarquee } from "@/components/site/source-marquee";
import type { TocItem } from "@/components/site/sticky-toc";
import { StudyTable, type StudyRow } from "@/components/site/study-table";
import { SyringeVisual } from "@/components/site/syringe-visual";
import { Button } from "@/components/ui/button";
import { SyringeInteractiveDemo } from "./syringe-preview";

export const instant = false;

export const metadata: Metadata = {
  title: "Design system preview",
  description:
    "Internal Stage 2 preview of My Peptide Guide tokens, layout shell, and reference components.",
  robots: {
    index: false,
    follow: false,
  },
};

const PREVIEW_TOC: readonly TocItem[] = [
  { id: "tokens", label: "Tokens & typography" },
  { id: "badges", label: "Badges & evidence ladder" },
  { id: "cards", label: "Peptide cards" },
  { id: "syringe", label: "Syringe visual" },
  { id: "chain-builder", label: "From chain to cell" },
  { id: "quick-facts", label: "Quick facts & takeaways" },
  { id: "tables", label: "Data tables" },
  { id: "reviewer", label: "Reviewer box states" },
  { id: "faq-references", label: "FAQ, citations & sources" },
];

const SWATCHES = [
  { name: "Primary (Petrol)", hex: "#0E5A7A", bg: "bg-primary", fg: "text-white" },
  {
    name: "Primary hover",
    hex: "#0A4361",
    bg: "bg-primary-hover",
    fg: "text-white",
  },
  { name: "Accent (Teal)", hex: "#1FA59C", bg: "bg-accent", fg: "text-ink" },
  { name: "Accent 2 (Sky)", hex: "#A9D0E8", bg: "bg-accent-2", fg: "text-ink" },
  {
    name: "Background (Paper)",
    hex: "#F3F7F8",
    bg: "bg-paper border border-border",
    fg: "text-ink",
  },
  { name: "Ink", hex: "#0C1A24", bg: "bg-ink", fg: "text-white" },
] as const;

const SAMPLE_QUICK_FACTS: readonly QuickFactRow[] = [
  { label: "Class", value: "GLP-1 receptor agonist (31-amino-acid backbone)" },
  { label: "Route", value: "Subcutaneous injection or oral tablet" },
  {
    label: "Label dose range",
    value: "0.25 mg to 2.4 mg once weekly (injectable prescribing label)",
    mono: true,
  },
  { label: "Elimination half-life", value: "~7 days (approx. 1 week)", mono: true },
  {
    label: "Storage",
    value: "Refrigerate unopened at 2–8 °C; check product label for in-use window",
  },
  { label: "Prescription required", value: "Yes" },
  { label: "WADA status", value: "Not prohibited (monitored)" },
];

const SAMPLE_TAKEAWAYS: readonly string[] = [
  "Semaglutide is an approved prescription medicine studied in large randomised controlled trials for type 2 diabetes, chronic weight management, and cardiovascular risk reduction.",
  "Gastrointestinal side effects (nausea, diarrhoea, constipation) are the most frequent adverse events and are most common during dose escalation.",
  "Compounded or research-labelled vials are not equivalent to approved manufactured products and have not undergone the same potency or sterility review.",
];

const SAMPLE_STUDIES: StudyRow[] = [
  {
    id: "step-1",
    studyName: "STEP 1 (Wilding et al.)",
    year: 2021,
    type: "RCT",
    sampleSize: "1,961",
    finding:
      "Once-weekly semaglutide 2.4 mg achieved −14.9% mean body-weight change at 68 weeks versus −2.4% with placebo alongside lifestyle intervention.",
    pmid: "33567185",
  },
  {
    id: "surmount-1",
    studyName: "SURMOUNT-1 (Jastreboff et al.)",
    year: 2022,
    type: "RCT",
    sampleSize: "2,539",
    finding:
      "Once-weekly tirzepatide (5 mg, 10 mg, or 15 mg) produced substantial mean body-weight reductions over 72 weeks in adults with obesity without diabetes.",
    pmid: "35658024",
  },
  {
    id: "select",
    studyName: "SELECT (Lincoff et al.)",
    year: 2023,
    type: "RCT",
    sampleSize: "17,604",
    finding:
      "Semaglutide 2.4 mg weekly reduced major adverse cardiovascular events (6.5% vs 8.0%; HR 0.80, 95% CI 0.72–0.90) over a mean 39.8-month follow-up.",
    pmid: "37952131",
  },
];

const COMPARISON_SUBJECTS: readonly ComparisonSubject[] = [
  { key: "semaglutide", label: "Semaglutide", sublabel: "GLP-1 agonist" },
  { key: "tirzepatide", label: "Tirzepatide", sublabel: "GIP / GLP-1 agonist" },
  { key: "bpc157", label: "BPC-157", sublabel: "Research pentadecapeptide" },
];

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    metric: "Legal status",
    values: {
      semaglutide: <LegalStatusBadge status="approved" size="sm" />,
      tirzepatide: <LegalStatusBadge status="approved" size="sm" />,
      bpc157: <LegalStatusBadge status="research-only" size="sm" />,
    },
  },
  {
    metric: "Evidence grade",
    values: {
      semaglutide: <EvidenceGradeBadge grade="A" showLabel size="sm" />,
      tirzepatide: <EvidenceGradeBadge grade="A" showLabel size="sm" />,
      bpc157: <EvidenceGradeBadge grade="D" showLabel size="sm" />,
    },
  },
  {
    metric: "Receptor target",
    values: {
      semaglutide: "GLP-1 receptor",
      tirzepatide: "GIP and GLP-1 receptors",
      bpc157: "No validated single human receptor target",
    },
  },
  {
    metric: "Typical frequency",
    values: {
      semaglutide: <span className="font-mono text-[13px]">Once weekly</span>,
      tirzepatide: <span className="font-mono text-[13px]">Once weekly</span>,
      bpc157: "No approved human dosing schedule",
    },
  },
  {
    metric: "Half-life",
    values: {
      semaglutide: <span className="font-mono text-[13px]">~7 days</span>,
      tirzepatide: <span className="font-mono text-[13px]">~5 days</span>,
      bpc157: "Not established in humans",
    },
  },
];

const TRACKER_ENTRIES: LegalTrackerRow[] = [
  {
    slug: "semaglutide",
    name: "Semaglutide",
    legalStatus: "approved",
    evidenceGrade: "A",
    approvedBrands: "Ozempic, Wegovy, Rybelsus",
    compoundingSummary: "Limited to specific statutory exceptions",
    prescriptionRequired: "Yes",
    wadaStatus: "Monitored",
    lastChecked: "2026-12-01",
  },
  {
    slug: "tirzepatide",
    name: "Tirzepatide",
    legalStatus: "approved",
    evidenceGrade: "A",
    approvedBrands: "Mounjaro, Zepbound",
    compoundingSummary: "Limited to specific statutory exceptions",
    prescriptionRequired: "Yes",
    wadaStatus: "Not prohibited",
    lastChecked: "2026-12-01",
  },
  {
    slug: "sermorelin",
    name: "Sermorelin",
    legalStatus: "compoundable",
    evidenceGrade: "B",
    approvedBrands: "Previously marketed; commercial brands discontinued",
    compoundingSummary: "Permitted via licensed compounding pharmacies with Rx",
    prescriptionRequired: "Yes",
    wadaStatus: "Prohibited (S2)",
    lastChecked: "2026-12-01",
  },
  {
    slug: "bpc-157",
    name: "BPC-157",
    legalStatus: "research-only",
    evidenceGrade: "D",
    approvedBrands: "None",
    compoundingSummary: "Not approved for human clinical use",
    prescriptionRequired: "Not prescribed",
    wadaStatus: "Prohibited (S0)",
    lastChecked: "2026-12-01",
  },
  {
    slug: "melanotan-ii",
    name: "Melanotan II",
    legalStatus: "restricted",
    evidenceGrade: "C",
    approvedBrands: "None",
    compoundingSummary: "Subject to regulatory safety warnings",
    prescriptionRequired: "Not prescribed",
    wadaStatus: "Not listed",
    lastChecked: "2026-12-01",
  },
];

const SAMPLE_FAQS: readonly FaqItem[] = [
  {
    question: "How are evidence grades A through D assigned?",
    answer:
      "Grade A covers approved medicines or multiple large human randomised controlled trials. Grade B reflects consistent human clinical trial data. Grade C covers early human or strong preclinical work. Grade D marks compounds supported only by animal models, cell work, or anecdote.",
  },
  {
    question: "Why does this site show dosing maths but not personal plans?",
    answer:
      "Dosing arithmetic (converting milligrams, millilitres, and syringe units) is objective maths that helps readers avoid calculation errors. Deciding whether a compound is appropriate for you, or picking a schedule, requires a licensed clinician.",
  },
  {
    question: "Why are MK-677 and NAD+ tagged 'Not a peptide'?",
    answer:
      "Readers often search for them alongside peptide therapies, so we cover them clearly while labelling their real chemical class: MK-677 is a small-molecule growth hormone secretagogue and NAD+ is a coenzyme.",
  },
];

const SAMPLE_REFERENCES: readonly ReferenceItem[] = [
  {
    id: "wilding-2021",
    authors: "Wilding JPH, Batterham RL, Calanna S, et al. (STEP 1 Study Group)",
    title: "Once-Weekly Semaglutide in Adults with Overweight or Obesity",
    source: "N Engl J Med",
    year: 2021,
    pmid: "33567185",
    doi: "10.1056/NEJMoa2032183",
  },
  {
    id: "jastreboff-2022",
    authors: "Jastreboff AM, Aronne LJ, Ahmad NN, et al. (SURMOUNT-1 Investigators)",
    title: "Tirzepatide Once Weekly for the Treatment of Obesity",
    source: "N Engl J Med",
    year: 2022,
    pmid: "35658024",
    doi: "10.1056/NEJMoa2206038",
  },
  {
    id: "lincoff-2023",
    authors: "Lincoff AM, Brown-Frandsen K, Colhoun HM, et al.",
    title: "Semaglutide and Cardiovascular Outcomes in Obesity without Diabetes",
    source: "N Engl J Med",
    year: 2023,
    pmid: "37952131",
  },
];

export default async function DevPreviewPage() {
  await connection();

  if (
    process.env.NODE_ENV === "production" &&
    process.env.ENABLE_DEV_PREVIEW !== "1"
  ) {
    notFound();
  }

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Design system preview" },
      ]}
      eyebrow="Stage 2 · Internal preview"
      title="Design system and component preview"
      subtitle="Every V3 token, typography role, layout primitive, and clinical reference component rendered with realistic sample fixtures. Hidden in production unless ENABLE_DEV_PREVIEW=1."
      headerMeta={
        <>
          <LegalStatusBadge status="approved" size="sm" />
          <EvidenceGradeBadge grade="A" showLabel size="sm" />
        </>
      }
      variant="health"
      lastUpdated="2 Dec 2026"
      toc={PREVIEW_TOC}
      currentPath="/dev/preview"
    >
      {/* 1. Tokens & Typography */}
      <section id="tokens" className="scroll-mt-24 space-y-6">
        <div>
          <p className="eyebrow">01 · Foundations</p>
          <h2 className="heading-section mt-2">Tokens, typography and controls</h2>
          <p className="sub mt-2 prose-measure">
            Fraunces for editorial headings, Hanken Grotesk for readable body
            prose (65–75 characters per line), and DM Mono with tabular figures
            for units, dates, and identifiers.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {SWATCHES.map((swatch) => (
            <div
              key={swatch.name}
              className={`rounded-2xl p-4 ${swatch.bg} ${swatch.fg}`}
            >
              <p className="font-sans text-[14px] font-medium">{swatch.name}</p>
              <p className="mt-1 font-mono text-[12px]">
                {swatch.hex}
              </p>
            </div>
          ))}
        </div>

        <div className="card-surface space-y-5 p-5 sm:p-6">
          <div>
            <p className="eyebrow">Buttons</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button variant="dark">Dark primary</Button>
              <Button variant="primary">Petrol primary</Button>
              <Button variant="light">Light secondary</Button>
              <Button variant="dark" size="sm">
                Small dark
              </Button>
              <Button variant="light" size="sm">
                Small light
              </Button>
            </div>
          </div>

          <div className="border-t border-border-subtle pt-5">
            <p className="eyebrow">Interactive filter pills</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="pill" data-active="true">
                Active filter
              </span>
              <span className="pill">Default pill</span>
              <span className="pill">
                Semaglutide <span className="font-mono text-[12px]">31</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Badges & Evidence Ladder */}
      <section id="badges" className="scroll-mt-24 space-y-6">
        <div>
          <p className="eyebrow">02 · Status & Evidence</p>
          <h2 className="heading-section mt-2">
            Legal status badges and 4-rung evidence ladder
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="card-surface space-y-5 p-5 sm:p-6">
            <div>
              <p className="eyebrow">Legal-status badges (D7)</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <LegalStatusBadge status="approved" />
                <LegalStatusBadge status="compoundable" />
                <LegalStatusBadge status="research-only" />
                <LegalStatusBadge status="restricted" />
              </div>
            </div>

            <div className="border-t border-border-subtle pt-5">
              <p className="eyebrow">Evidence-grade badges (D6)</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <EvidenceGradeBadge grade="A" showLabel />
                <EvidenceGradeBadge grade="B" showLabel />
                <EvidenceGradeBadge grade="C" showLabel />
                <EvidenceGradeBadge grade="D" showLabel />
              </div>
            </div>
          </div>

          <div className="card-surface p-5 sm:p-6">
            <p className="eyebrow mb-3">Evidence ladder (4 rungs, A–D)</p>
            <EvidenceLadder
              activeGrade="A"
              note="Semaglutide holds Grade A evidence across multiple large phase 3 randomised controlled trials."
            />
          </div>
        </div>
      </section>

      {/* 3. Peptide Cards */}
      <section id="cards" className="scroll-mt-24 space-y-6">
        <div>
          <p className="eyebrow">03 · Directory Cards</p>
          <h2 className="heading-section mt-2">Peptide cards</h2>
          <p className="sub mt-2 prose-measure">
            Approved medicines appear first; compounds outside the peptide class
            carry an explicit &ldquo;Not a peptide&rdquo; flag.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <PeptideCard
            name="Semaglutide"
            slug="semaglutide"
            category="GLP-1 & metabolic"
            summary="Prescription GLP-1 receptor agonist studied in large human trials for type 2 diabetes and weight management."
            legalStatus="approved"
            evidenceGrade="A"
            route="Subcutaneous / Oral"
            halfLife="~7 days"
          />
          <PeptideCard
            name="BPC-157"
            slug="bpc-157"
            category="Healing & recovery"
            summary="Synthetic 15-amino-acid fragment studied mainly in rodent tendon and gut models, with very limited human trial data."
            legalStatus="research-only"
            evidenceGrade="D"
            route="Studied injectable / oral"
            halfLife="Unknown in humans"
          />
          <PeptideCard
            name="MK-677"
            slug="mk-677"
            category="Growth hormone"
            summary="Oral small-molecule ghrelin mimetic often grouped with peptides, studied for growth hormone and IGF-1 elevation."
            legalStatus="research-only"
            evidenceGrade="C"
            isPeptide={false}
            route="Oral"
            halfLife="~24 hours"
          />
        </div>
      </section>

      {/* 4. Syringe Visual */}
      <section id="syringe" className="scroll-mt-24 space-y-6">
        <div>
          <p className="eyebrow">04 · Calculator Visual</p>
          <h2 className="heading-section mt-2">Insulin syringe visual</h2>
          <p className="sub mt-2 prose-measure">
            Prop-driven inline SVG with real tick spacing for U-100 (1 mL / 2u
            minor), U-50 (0.5 mL / 1u minor, 5u medium), and U-30 (0.3 mL / 1u
            minor, 5u major).
          </p>
        </div>

        <SyringeInteractiveDemo />

        <div className="grid grid-cols-1 gap-4">
          <SyringeVisual syringeType="U-50" units={12} />
          <SyringeVisual syringeType="U-30" units={8} />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SyringeVisual syringeType="U-100" units={1.5} />
            <SyringeVisual syringeType="U-30" units={36} />
          </div>
        </div>
      </section>

      {/* 5. Chain Builder */}
      <section id="chain-builder" className="scroll-mt-24 space-y-6">
        <div>
          <p className="eyebrow">05 · Interactive Explainer</p>
          <h2 className="heading-section mt-2">
            A peptide, from chain to cell.
          </h2>
        </div>

        <ChainBuilder />
      </section>

      {/* 6. Quick Facts & Key Takeaways */}
      <section id="quick-facts" className="scroll-mt-24 space-y-6">
        <div>
          <p className="eyebrow">06 · Profile Blocks</p>
          <h2 className="heading-section mt-2">Quick facts and callouts</h2>
        </div>

        <KeyTakeaways
          title="Semaglutide at a glance"
          items={SAMPLE_TAKEAWAYS}
        />

        <QuickFactsTable
          title="Semaglutide quick facts"
          subtitle="Reference summary · Approved prescription medicine"
          legalStatus="approved"
          rows={SAMPLE_QUICK_FACTS}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <KeyTakeaways variant="note" eyebrow="Maths, not prescriptions">
            Reconstitution calculators compute concentration and syringe units
            from the vial size, water volume, and dose you enter. They never
            recommend a dose.
          </KeyTakeaways>
          <KeyTakeaways variant="caution" eyebrow="Spotting unsafe products">
            Vials labelled &ldquo;research use only&rdquo; are not reviewed for
            sterility, purity, or accurate fill weight for human use.
          </KeyTakeaways>
        </div>
      </section>

      {/* 7. Data Tables (TanStack Table v9) */}
      <section id="tables" className="scroll-mt-24 space-y-8">
        <div>
          <p className="eyebrow">07 · TanStack Data Tables</p>
          <h2 className="heading-section mt-2">
            Study, comparison and legal-status tables
          </h2>
          <p className="sub mt-2 prose-measure">
            Built with TanStack Table. Every table scrolls sideways cleanly on
            375px viewports with a sticky first column so row names stay
            visible.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="heading-sub">Key clinical studies</h3>
          <StudyTable studies={SAMPLE_STUDIES} />
        </div>

        <div className="space-y-3">
          <h3 className="heading-sub">Side-by-side comparison</h3>
          <ComparisonTable
            subjects={COMPARISON_SUBJECTS}
            rows={COMPARISON_ROWS}
          />
        </div>

        <div className="space-y-3">
          <h3 className="heading-sub">Legal-status tracker</h3>
          <LegalTrackerTable entries={TRACKER_ENTRIES} />
        </div>
      </section>

      {/* 8. Reviewer Box States (D2) */}
      <section id="reviewer" className="scroll-mt-24 space-y-5">
        <div>
          <p className="eyebrow">08 · Clinical Attribution (D2)</p>
          <h2 className="heading-section mt-2">Reviewer box and pending state</h2>
          <p className="sub mt-2 prose-measure">
            The reviewer box returns null when no reviewer is linked. Health
            pages show the neutral pending notice below until a real credentialed
            reviewer signs off.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <p className="eyebrow mb-2">
              Default pre-launch state (no reviewer linked)
            </p>
            <MedicalReviewPending lastUpdated="2 Dec 2026" />
          </div>

          <div>
            <p className="eyebrow mb-2">
              Linked-reviewer layout preview (sample fixture — not a real person)
            </p>
            <ReviewerBox
              reviewer={{
                name: "Sample Clinical Reviewer",
                credentials: "PharmD",
                role: "Layout fixture only",
                licenceNumber: "PREVIEW-000",
              }}
              author={{ name: "Editorial Desk" }}
              lastReviewed="2 Dec 2026"
            />
          </div>
        </div>
      </section>

      {/* 9. FAQ, Citations & Source Marquee */}
      <section id="faq-references" className="scroll-mt-24 space-y-8">
        <div>
          <p className="eyebrow">09 · Reference Endmatter</p>
          <h2 className="heading-section mt-2">FAQ, citations and sources</h2>
        </div>

        <div className="card-surface p-5 sm:p-6">
          <p className="eyebrow mb-2">Quick answers</p>
          <FaqAccordion items={SAMPLE_FAQS} defaultOpenFirst />
        </div>

        <ReferencesList references={SAMPLE_REFERENCES} />

        <div className="card-surface py-7 px-4">
          <SourceMarquee />
        </div>
      </section>
    </PageShell>
  );
}
