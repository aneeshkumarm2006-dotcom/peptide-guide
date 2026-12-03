import Link from "next/link";
import { BrandLogo } from "@/components/site/brand-logo";
import { CookieSettingsLink } from "@/components/site/cookie-settings-link";
import { FooterReportErrorLink } from "@/components/site/footer-report-error-link";
import { FooterNewsletter } from "@/components/newsletter/footer-newsletter";
import { getPublicEnv } from "@/lib/env-client";
import { SITE_NAME } from "@/lib/site";

const FOOTER_COLUMNS = [
  {
    heading: "Reference",
    links: [
      { label: "Peptide index", href: "/peptides" },
      { label: "Browse by goal", href: "/goals" },
      { label: "Comparisons", href: "/compare" },
      { label: "Glossary", href: "/glossary" },
    ],
  },
  {
    heading: "Tools",
    links: [
      { label: "All tools", href: "/tools" },
      {
        label: "Reconstitution calculator",
        href: "/tools/reconstitution-calculator",
      },
      { label: "Dose calculator", href: "/tools/dose-calculator" },
      { label: "Unit converter", href: "/tools/unit-converter" },
      { label: "Legal-status tracker", href: "/tools/legal-status" },
    ],
  },
  {
    heading: "Learn",
    links: [
      { label: "Guides", href: "/guides" },
      { label: "Research summaries", href: "/research" },
      { label: "Updates & news", href: "/news" },
      { label: "FAQ", href: "/faq" },
      { label: "Methodology", href: "/methodology" },
    ],
  },
  {
    heading: "Standards",
    links: [
      { label: "About", href: "/about" },
      { label: "Editorial policy", href: "/editorial-policy" },
      { label: "Medical disclaimer", href: "/medical-disclaimer" },
      { label: "Reviewers", href: "/reviewers" },
      { label: "Corrections", href: "/corrections" },
      { label: "Contact", href: "/contact" },
    ],
  },
] as const;

export function SiteFooter() {
  const { NEXT_PUBLIC_GA_ID, NEXT_PUBLIC_CLARITY_ID } = getPublicEnv();

  return (
    <footer className="mt-16 border-t border-border bg-paper-2 pt-12 pb-12 sm:mt-20 sm:pt-16">
      <div className="wrap space-y-10">
        <FooterNewsletter />

        <div className="grid grid-cols-2 gap-8 md:grid-cols-4 lg:grid-cols-[1.5fr_repeat(4,1fr)]">
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <BrandLogo />
            <p className="mt-3.5 max-w-[30ch] text-[14.5px] leading-[1.55] text-body">
              Independent peptide reference built on primary sources. Operated
              by Davnoot.
            </p>
            <p className="mt-3 max-w-[32ch] text-[13.5px] leading-[1.55] text-eyebrow">
              No commerce: we do not sell peptides, list sellers, clinics or
              pharmacies, run product ads, or take commissions. Outbound links
              go to primary sources only.
            </p>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <h2 className="font-mono text-[12px] font-medium uppercase tracking-[0.14em] text-eyebrow">
                {column.heading}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      prefetch={false}
                      className="text-[14.5px] text-ink-2 transition-colors hover:text-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-border-subtle pt-6 space-y-4">
          <p className="max-w-[74ch] text-[13px] leading-[1.6] text-eyebrow">
            Educational reference only, not medical or legal advice. Maths, not
            prescriptions: {SITE_NAME} presents cited label doses for approved
            medicines, reported study doses for research compounds, and dosing
            maths, never personal treatment plans. Speak with a licensed
            clinician or pharmacist about your own health. For adults 18+.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 text-[13px] text-eyebrow">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              <span>{SITE_NAME} · Operated by Davnoot</span>
              <Link
                href="/privacy"
                prefetch={false}
                className="underline decoration-border underline-offset-4 transition-colors hover:text-primary"
              >
                Privacy
              </Link>
              <Link
                href="/terms"
                prefetch={false}
                className="underline decoration-border underline-offset-4 transition-colors hover:text-primary"
              >
                Terms
              </Link>
              <CookieSettingsLink
                gaId={NEXT_PUBLIC_GA_ID}
                clarityId={NEXT_PUBLIC_CLARITY_ID}
              />
            </div>

            <FooterReportErrorLink />
          </div>
        </div>
      </div>
    </footer>
  );
}
