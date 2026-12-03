import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, Check } from "lucide-react";
import { ContactForm } from "@/components/site/contact-form";
import { PageShell } from "@/components/site/page-shell";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact & report an error",
  description:
    "Send editorial feedback, report a factual or citation error, or ask a privacy question. My Peptide Guide does not offer personal medical advice or seller referrals.",
  alternates: {
    canonical: absoluteUrl("/contact"),
  },
};

function ContactFormFallback() {
  return (
    <div className="card-surface p-6 sm:p-7 space-y-4">
      <div className="h-5 w-40 rounded bg-muted" />
      <div className="h-12 w-full rounded-xl bg-muted" />
      <div className="h-12 w-full rounded-xl bg-muted" />
      <div className="h-32 w-full rounded-xl bg-muted" />
    </div>
  );
}

export default function ContactPage() {
  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Contact" },
      ]}
      eyebrow="Contact"
      title="Contact & report an error"
      subtitle="Flag a citation error, send an outdated legal-status notice, ask about clinical reviewing, or send a privacy request to the editorial team at Davnoot."
      currentPath="/contact"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] lg:items-start">
        <Suspense fallback={<ContactFormFallback />}>
          <ContactForm />
        </Suspense>

        <aside aria-label="Editorial contact guidelines" className="space-y-4">
          <div className="card-surface p-5 sm:p-6 space-y-4">
            <h2 className="heading-sub">What we can help with</h2>
            <ul className="space-y-2.5 text-[14.5px] leading-[1.55] text-ink-2">
              <li className="flex items-start gap-2.5">
                <Check
                  className="mt-1 h-4 w-4 shrink-0 text-status-approved-fg"
                  aria-hidden="true"
                />
                <span>
                  Factual errors, misquoted study outcomes, or broken PubMed and
                  DOI citations.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check
                  className="mt-1 h-4 w-4 shrink-0 text-status-approved-fg"
                  aria-hidden="true"
                />
                <span>
                  Primary regulatory updates or label revisions that need adding
                  to the{" "}
                  <Link
                    href="/tools/legal-status"
                    className="text-primary underline underline-offset-2 hover:text-primary-hover"
                  >
                    legal-status tracker
                  </Link>
                  .
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check
                  className="mt-1 h-4 w-4 shrink-0 text-status-approved-fg"
                  aria-hidden="true"
                />
                <span>
                  Enquiries from licensed clinicians (MD, PharmD, NP) interested
                  in clinical review.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check
                  className="mt-1 h-4 w-4 shrink-0 text-status-approved-fg"
                  aria-hidden="true"
                />
                <span>
                  Privacy or data-deletion requests regarding newsletter emails
                  or past contact submissions.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-[20px] border border-border bg-paper-2 p-5 sm:p-6 space-y-3">
            <h2 className="flex items-center gap-2 font-sans text-[17px] font-semibold text-ink">
              <AlertCircle
                className="h-4.5 w-4.5 text-status-research-fg"
                aria-hidden="true"
              />
              What we cannot answer
            </h2>
            <p className="text-[14px] leading-[1.6] text-body">
              We cannot give personal medical advice, interpret lab results,
              suggest personal dosing schedules, or recommend any seller,
              clinic, or pharmacy. Commercial pitches and affiliate requests are
              not accepted.
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-[13.5px]">
              <Link
                href="/medical-disclaimer"
                className="font-medium text-primary hover:underline"
              >
                Medical disclaimer
              </Link>
              <Link
                href="/corrections"
                className="font-medium text-primary hover:underline"
              >
                Corrections log
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
