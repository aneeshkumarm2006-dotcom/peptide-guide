import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Clock,
  Scale,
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
import { CatalogCard } from "@/components/site/catalog-card";
import { CategoryCard } from "@/components/site/category-card";
import { ComparisonList } from "@/components/site/comparison-list";
import { SearchCombobox } from "@/components/site/search-combobox";
import { SiteImage } from "@/components/site/site-image";
import { SourceMarquee } from "@/components/site/source-marquee";
import {
  formatDisplayDate,
  formatUpdatedLabel,
  getCatalogData,
  getPopularPeptides,
  getPublishedComparisons,
  getPublishedGoals,
  getPublishedPeople,
  getPublishedPosts,
  getSiteStats,
} from "@/lib/data/index";
import { sortCatalog } from "@/lib/peptides/catalog";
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
  approved: "Approved for defined medical uses",
  compoundable: "Can be compounded on prescription",
  "research-only": "Not approved for use in people",
  restricted: "On a safety-risk or restriction list",
};

const STANDARDS = [
  {
    title: "Primary sources only",
    text: "Trials, drug labels and regulator notices. Never vendor pages.",
  },
  {
    title: "Maths, not prescriptions",
    text: "Calculators do arithmetic. We never suggest a dose.",
  },
  {
    title: "Dated and corrected",
    text: "Every check shows its date, and fixes are logged in public.",
  },
] as const;

const HOME_FAQS: readonly FaqItem[] = [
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
    catalog,
  ] = await Promise.all([
    getPopularPeptides(4),
    getPublishedGoals(),
    getPublishedComparisons(6),
    getPublishedPeople("reviewer"),
    getPublishedPosts("guide", 3),
    getPublishedPosts("news", 3),
    getSiteStats(),
    getCatalogData(),
  ]);

  const visibleGoals = goals.slice(0, 8);
  const catalogById = new Map(catalog.items.map((item) => [item.id, item]));
  const popularItems = popularPeptides.flatMap((peptide) => {
    const item = catalogById.get(peptide.id);
    return item ? [item] : [];
  });
  const approvedFirst = sortCatalog(catalog.items, "approved-first");
  const goalMembers = (slug: string) =>
    approvedFirst
      .filter((item) => item.categories.some((c) => c.slug === slug))
      .map((item) => ({ name: item.name, legalStatus: item.legalStatus }));
  const trackerUpdatedLabel = formatUpdatedLabel(
    stats.latestRegulatoryCheckedDate ?? stats.latestUpdatedAt,
  );
  const tools = [
    {
      title: "Reconstitution calculator",
      description: "Vial, water and target dose into syringe units.",
      href: "/tools/reconstitution-calculator",
      Icon: Calculator,
    },
    {
      title: "Dose-to-units calculator",
      description: "Syringe markings from a known strength.",
      href: "/tools/dose-calculator",
      Icon: Syringe,
    },
    {
      title: "Unit converter",
      description: "mcg, mg and IU, with cited conversion factors.",
      href: "/tools/unit-converter",
      Icon: Scale,
    },
    {
      title: "Legal-status tracker",
      description: "Approval and compounding status, with dates.",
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

      {/* 2. POPULAR PEPTIDES (one row; renders only what exists in DB) */}
      {popularItems.length > 0 ? (
        <section
          aria-labelledby="popular-peptides-heading"
          className="sec-tight"
        >
          <div className="wrap">
            <SectionHead
              eyebrow="Peptide index"
              title="Popular peptides"
              headingId="popular-peptides-heading"
              action={
                <Link href="/peptides" className="btn btn-light btn-sm shrink-0">
                  Browse all {stats.totalPeptides}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {popularItems.map((item) => (
                <CatalogCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. BROWSE BY CATEGORY (compact tiles, counts computed from DB) */}
      {visibleGoals.length > 0 ? (
        <section aria-labelledby="goals-heading" className="sec-tight">
          <div className="wrap">
            <SectionHead
              eyebrow="Browse by category"
              title="Start with what you are reading about"
              headingId="goals-heading"
              action={
                <Link
                  href="/categories"
                  prefetch={false}
                  className="btn btn-light btn-sm shrink-0"
                >
                  All {goals.length} categories
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {visibleGoals.map((goal) => (
                <CategoryCard
                  key={goal.id}
                  name={goal.name}
                  slug={goal.slug}
                  peptides={goalMembers(goal.slug)}
                  headingLevel="h3"
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 4. TOOLS STRIP */}
      <section aria-labelledby="tools-strip-heading" className="sec-tight">
        <div className="wrap">
          <SectionHead
            eyebrow="Tools"
            title="Maths, not prescriptions."
            headingId="tools-strip-heading"
            sub="They run in your browser. Nothing you enter is stored."
            action={
              <Link href="/tools" className="btn btn-light btn-sm shrink-0">
                All tools
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tools.map(({ title, description, href, Icon }) => (
              <Link
                key={href}
                href={href}
                className="group card-interactive flex flex-col p-5"
              >
                <Icon
                  className="h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <h3 className="mt-4 font-serif text-[20px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
                  {title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.5] text-body">
                  {description}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. LEGAL STATUS AT A GLANCE (computed counts + Updated {date}) */}
      <section aria-labelledby="legal-glance-heading" className="sec-tight">
        <div className="wrap">
          <SectionHead
            eyebrow="Know the rules"
            title="Legal status at a glance"
            headingId="legal-glance-heading"
            action={
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                {trackerUpdatedLabel ? (
                  <span
                    data-testid="home-legal-updated"
                    className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[12px] text-eyebrow"
                  >
                    {trackerUpdatedLabel}
                  </span>
                ) : null}
                <Link href="/tools/legal-status" className="btn btn-dark btn-sm">
                  Open tracker
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            }
          />

          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {LEGAL_STATUSES.map((status) => (
              <Link
                key={status}
                href="/tools/legal-status"
                data-home-status-count={status}
                className="card-interactive flex flex-col gap-3 p-4 sm:p-5"
              >
                <div>
                  <LegalStatusBadge status={status} size="sm" />
                </div>
                <div>
                  <p className="font-mono text-[30px] font-medium leading-none text-ink tabular-nums">
                    {stats.legalStatusCounts[status]}
                  </p>
                  <p className="mt-2 text-[13px] leading-[1.45] text-eyebrow">
                    {STATUS_GLANCE_NOTES[status]}
                  </p>
                </div>
              </Link>
            ))}
          </div>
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
              Drag the slider or pick a real example.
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

      {/* 7. POPULAR COMPARISONS (compact list; hidden when none are published) */}
      {comparisons.length > 0 ? (
        <section aria-labelledby="comparisons-heading" className="sec-tight">
          <div className="wrap">
            <SectionHead
              eyebrow="Side by side"
              title="Popular comparisons"
              headingId="comparisons-heading"
              action={
                <Link
                  href="/compare"
                  prefetch={false}
                  className="btn btn-light btn-sm shrink-0"
                >
                  All comparisons
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />

            <ComparisonList items={comparisons} className="mt-7" />
          </div>
        </section>
      ) : null}

      {/* 8. OUR STANDARDS (D2 honest review status, no invented reviewers) */}
      <section aria-labelledby="standards-heading" className="sec-tight">
        <div className="wrap">
          <SectionHead
            eyebrow="Our standards"
            title="Built to be straight with you."
            headingId="standards-heading"
            sub="We sell nothing and list no sellers, clinics or pharmacies."
            action={
              <div className="flex shrink-0 flex-wrap gap-2.5">
                <Link
                  href="/methodology"
                  prefetch={false}
                  className="btn btn-light btn-sm"
                >
                  Our methodology
                </Link>
                <Link
                  href="/editorial-policy"
                  prefetch={false}
                  className="btn btn-light btn-sm"
                >
                  Editorial policy
                </Link>
              </div>
            }
          />

          <ul className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            {STANDARDS.map((point) => (
              <li key={point.title} className="card-surface p-5">
                <p className="text-[16px] font-medium text-ink">{point.title}</p>
                <p className="mt-1 text-[14px] leading-[1.5] text-body">
                  {point.text}
                </p>
              </li>
            ))}
          </ul>

          {reviewers.length > 0 ? (
            <div
              aria-label="Clinical reviewers"
              className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-border bg-paper-2 px-5 py-4"
            >
              <p className="text-[14px] font-semibold text-ink">Reviewed by</p>
              {reviewers.map((person) => (
                <Link
                  key={person.id}
                  href={`/reviewers/${person.slug}`}
                  prefetch={false}
                  className="inline-flex items-center gap-2.5 text-[14px] font-medium text-ink hover:text-primary hover:underline underline-offset-3"
                >
                  {person.photo ? (
                    <SiteImage
                      src={person.photo.publicId}
                      alt={person.photo.alt}
                      width={32}
                      height={32}
                      className="h-8 w-8 shrink-0 rounded-full border border-border object-cover"
                    />
                  ) : null}
                  {person.name}
                  {person.credentials ? `, ${person.credentials}` : ""}
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-border bg-paper-2 px-5 py-4">
              <Clock
                className="mt-0.5 h-4.5 w-4.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="text-[14px] leading-[1.55] text-body">
                <span className="font-semibold text-ink">Medical review pending.</span>{" "}
                No licensed clinician has signed off our health pages yet, so
                we don&apos;t claim one has.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 9. LATEST GUIDES & NEWS (up to 3 each; renders only what exists in DB) */}
      {latestGuides.length > 0 || latestNews.length > 0 ? (
        <section aria-labelledby="guides-news-heading" className="sec-tight">
          <div className="wrap space-y-10">
            {latestGuides.length > 0 ? (
              <div>
                <SectionHead
                  eyebrow="Learn"
                  title="Latest guides"
                  headingId="guides-news-heading"
                  action={
                    <Link
                      href="/guides"
                      prefetch={false}
                      className="btn btn-light btn-sm shrink-0"
                    >
                      All guides
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  }
                />

                <div
                  className={cn(
                    "mt-7 grid grid-cols-1 gap-4",
                    latestGuides.length === 2 && "md:grid-cols-2",
                    latestGuides.length >= 3 && "md:grid-cols-3",
                  )}
                >
                  {latestGuides.map((post) => (
                    <PostTeaser
                      key={post.id}
                      href={`/guides/${post.slug}`}
                      kicker={`Guide · ${post.readingTimeMinutes} min read`}
                      title={post.title}
                      dek={post.dek}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {latestNews.length > 0 ? (
              <div>
                <div className="flex items-end justify-between gap-4">
                  <h3
                    id={
                      latestGuides.length === 0
                        ? "guides-news-heading"
                        : "latest-news-heading"
                    }
                    className="heading-sub"
                  >
                    Latest news
                  </h3>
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
                    <PostTeaser
                      key={post.id}
                      href={`/news/${post.slug}`}
                      kicker={
                        post.publishedAt
                          ? `Update · ${formatDisplayDate(post.publishedAt)}`
                          : "Update"
                      }
                      title={post.title}
                      dek={post.dek}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* 10. FAQ (V3 2-column split, 7 questions) */}
      <section aria-labelledby="home-faq-heading" className="sec-tight">
        <div className="wrap">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="eyebrow">Quick answers</p>
              <h2 id="home-faq-heading" className="heading-section mt-2.5">
                Questions people ask first.
              </h2>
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

function SectionHead({
  eyebrow,
  title,
  headingId,
  sub,
  action,
}: {
  eyebrow: string;
  title: string;
  headingId: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={headingId} className="heading-section mt-2.5">
          {title}
        </h2>
        {sub ? <p className="sub mt-2.5 max-w-[54ch]">{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}

function PostTeaser({
  href,
  kicker,
  title,
  dek,
}: {
  href: string;
  kicker: string;
  title: string;
  dek: string;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="group card-interactive flex flex-col p-5"
    >
      <p className="font-mono text-[11.5px] uppercase tracking-[0.1em] text-eyebrow">
        {kicker}
      </p>
      <h3 className="mt-2.5 font-serif text-[21px] font-normal leading-[1.22] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary">
        {title}
      </h3>
      <p className="mt-2 line-clamp-2 text-[14px] leading-[1.55] text-body">
        {dek}
      </p>
    </Link>
  );
}
