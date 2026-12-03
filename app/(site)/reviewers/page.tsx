import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PageShell } from "@/components/site/page-shell";
import { SiteImage } from "@/components/site/site-image";
import { getPublishedPeople } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Medical reviewers & editorial team",
  description:
    "Clinical review status, practitioner verification standards, and the editorial authors behind My Peptide Guide.",
  alternates: {
    canonical: absoluteUrl("/reviewers"),
  },
};

export default async function ReviewersPage() {
  const [reviewers, authors] = await Promise.all([
    getPublishedPeople("reviewer"),
    getPublishedPeople("author"),
  ]);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Reviewers & authors" },
      ]}
      eyebrow="Clinical review"
      title="Medical reviewers & editorial team"
      subtitle="Every clinical sign-off on My Peptide Guide requires a named, licensed clinician with verifiable credentials and a public conflict-of-interest statement."
      currentPath="/reviewers"
    >
      {/* Medical reviewers roster or honest D2 appointment empty state */}
      <section aria-labelledby="medical-reviewers-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Clinical oversight</p>
            <h2 id="medical-reviewers-heading" className="heading-section mt-2">
              Medical reviewers
            </h2>
          </div>
          <span className="font-mono text-[12.5px] text-eyebrow tabular-nums">
            {reviewers.length}{" "}
            {reviewers.length === 1 ? "active reviewer" : "active reviewers"}
          </span>
        </div>

        {reviewers.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {reviewers.map((person) => (
              <article
                key={person.id}
                className="card-surface flex flex-col justify-between gap-4 p-5 sm:p-6"
              >
                <div className="flex items-start gap-4">
                  {person.photo ? (
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-border bg-paper-2">
                      <SiteImage
                        src={person.photo.publicId}
                        alt={person.photo.alt}
                        width={person.photo.width ?? 128}
                        height={person.photo.height ?? 128}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : null}

                  <div className="min-w-0 space-y-1">
                    <h3 className="font-serif text-[22px] font-normal leading-[1.2] text-ink">
                      <Link
                        href={`/reviewers/${person.slug}`}
                        className="transition-colors hover:text-primary"
                      >
                        {person.name}
                        {person.credentials ? `, ${person.credentials}` : ""}
                      </Link>
                    </h3>
                    {person.jobTitle ? (
                      <p className="text-[14px] text-eyebrow">
                        {person.jobTitle}
                      </p>
                    ) : null}
                    {person.licenceNumber ? (
                      <p className="font-mono text-[12px] text-eyebrow">
                        Licence {person.licenceNumber}
                        {person.licenceLookupUrl ? (
                          <>
                            {" · "}
                            <a
                              href={person.licenceLookupUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              Verify
                              <ExternalLink
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </a>
                          </>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                </div>

                <p className="text-[14.5px] leading-[1.6] text-body">
                  {person.bio}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3.5 text-[13.5px]">
                  <span className="text-eyebrow">
                    Conflicts: {person.conflicts}
                  </span>
                  <Link
                    href={`/reviewers/${person.slug}`}
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    View reviewed pages
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div
            data-testid="reviewers-empty-state"
            className="card-surface p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-paper-2 text-primary">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-2 max-w-[66ch]">
                <h3 className="font-serif text-[24px] font-normal leading-[1.2] text-ink">
                  No medical reviewer yet
                </h3>
                <p className="text-[15.5px] leading-[1.65] text-body">
                  No licensed clinician (MD, PharmD, or NP) has been linked to
                  review health pages on My Peptide Guide. We never invent
                  reviewer names, use stock photos, or label a page as
                  &ldquo;clinician-reviewed&rdquo; without a real named
                  practitioner on record.
                </p>
                <p className="text-[15px] leading-[1.62] text-body">
                  Until a contracted reviewer signs off a page, every health
                  page displays a neutral &ldquo;Medical review pending&rdquo;
                  notice alongside its primary-source citations and last updated
                  date.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-paper-2 p-5 space-y-3">
              <p className="flex items-center gap-2 font-mono text-[12px] font-medium uppercase tracking-[0.12em] text-eyebrow">
                <ShieldCheck
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                What every appointed reviewer profile will publish
              </p>
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-[14.5px] leading-[1.55] text-ink-2">
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-1 h-4 w-4 shrink-0 text-status-approved-fg"
                    aria-hidden="true"
                  />
                  <span>Full name, degree, and clinical credentials</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-1 h-4 w-4 shrink-0 text-status-approved-fg"
                    aria-hidden="true"
                  />
                  <span>Active licence number with official registry link</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-1 h-4 w-4 shrink-0 text-status-approved-fg"
                    aria-hidden="true"
                  />
                  <span>Written conflict-of-interest disclosure</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-1 h-4 w-4 shrink-0 text-status-approved-fg"
                    aria-hidden="true"
                  />
                  <span>Dated log of every health page they signed off</span>
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link href="/editorial-policy" className="btn btn-dark btn-sm">
                Read our review workflow
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/contact" className="btn btn-light btn-sm">
                Clinician enquiry
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Editorial authors section */}
      <section aria-labelledby="editorial-authors-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Writing &amp; verification</p>
            <h2 id="editorial-authors-heading" className="heading-section mt-2">
              Editorial authors
            </h2>
          </div>
          <span className="font-mono text-[12.5px] text-eyebrow tabular-nums">
            {authors.length} {authors.length === 1 ? "profile" : "profiles"}
          </span>
        </div>

        {authors.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {authors.map((author) => (
              <article
                key={author.id}
                className="card-surface flex flex-col justify-between gap-4 p-5 sm:p-6"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3.5">
                    {author.photo ? (
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-border bg-paper-2">
                        <SiteImage
                          src={author.photo.publicId}
                          alt={author.photo.alt}
                          width={author.photo.width ?? 112}
                          height={author.photo.height ?? 112}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}
                    <div className="min-w-0">
                      <h3 className="font-serif text-[22px] font-normal leading-[1.2] text-ink">
                        <Link
                          href={`/authors/${author.slug}`}
                          className="transition-colors hover:text-primary"
                        >
                          {author.name}
                          {author.credentials ? `, ${author.credentials}` : ""}
                        </Link>
                      </h3>
                      {author.jobTitle ? (
                        <p className="mt-0.5 text-[14px] text-eyebrow">
                          {author.jobTitle}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <p className="text-[14.5px] leading-[1.6] text-body">
                    {author.bio}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3.5">
                  <span className="font-mono text-[12px] text-eyebrow">
                    Operated by Davnoot
                  </span>
                  <Link
                    href={`/authors/${author.slug}`}
                    className="inline-flex items-center gap-1 text-[13.5px] font-medium text-primary hover:underline"
                  >
                    View author profile
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card-surface p-6 text-[15px] text-body">
            <p className="flex items-center gap-2.5">
              <Users className="h-4.5 w-4.5 text-eyebrow" aria-hidden="true" />
              <span>Author profiles are maintained in our editorial desk.</span>
            </p>
          </div>
        )}
      </section>
    </PageShell>
  );
}
