import Link from "next/link";
import {
  ArrowRight,
  ExternalLink,
  FileText,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { PageShell } from "@/components/site/page-shell";
import { SiteImage } from "@/components/site/site-image";
import {
  formatDisplayDate,
  type PersonContributionDTO,
  type PersonDTO,
} from "@/lib/data/index";

export interface PersonProfileViewProps {
  person: PersonDTO;
  mode: "author" | "reviewer";
  contributions: readonly PersonContributionDTO[];
}

export function PersonProfileView({
  person,
  mode,
  contributions,
}: PersonProfileViewProps) {
  const isReviewer = mode === "reviewer";
  const displayName =
    person.credentials.trim().length > 0
      ? `${person.name}, ${person.credentials}`
      : person.name;

  const currentPath = isReviewer
    ? `/reviewers/${person.slug}`
    : `/authors/${person.slug}`;

  const breadcrumbs = isReviewer
    ? [
        { label: "Home", href: "/" },
        { label: "Reviewers", href: "/reviewers" },
        { label: person.name },
      ]
    : [
        { label: "Home", href: "/" },
        { label: "Reviewers & authors", href: "/reviewers" },
        { label: person.name },
      ];

  return (
    <PageShell
      breadcrumbs={breadcrumbs}
      eyebrow={isReviewer ? "Medical reviewer" : "Editorial author"}
      title={displayName}
      subtitle={person.jobTitle}
      headerMeta={
        <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] text-eyebrow">
          {person.credentials.trim().length > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-status-approved-border bg-status-approved-bg px-3 py-1 text-status-approved-fg">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {person.credentials}
            </span>
          ) : null}

          {person.licenceNumber ? (
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-ink-2">
              Licence {person.licenceNumber}
            </span>
          ) : null}

          {person.licenceLookupUrl ? (
            <a
              href={person.licenceLookupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper-2 px-3 py-1 text-primary transition-colors hover:border-primary/40 hover:text-primary-hover"
            >
              Verify licence
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      }
      currentPath={currentPath}
    >
      <section
        aria-labelledby="person-bio-heading"
        className="card-surface p-5 sm:p-7"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          {person.photo ? (
            <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl border border-border bg-paper-2">
              <SiteImage
                src={person.photo.publicId}
                alt={person.photo.alt}
                width={person.photo.width ?? 224}
                height={person.photo.height ?? 224}
                className="h-full w-full object-cover"
              />
            </div>
          ) : null}

          <div className="min-w-0 flex-1 space-y-5">
            <div className="space-y-2.5">
              <h2 id="person-bio-heading" className="heading-sub">
                Background
              </h2>
              <p className="prose-measure text-[16px] leading-[1.68] text-body">
                {person.bio}
              </p>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-paper-2 p-4 space-y-1.5">
              <p className="flex items-center gap-2 font-mono text-[11.5px] font-medium uppercase tracking-[0.12em] text-eyebrow">
                <Scale className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Conflicts of interest
              </p>
              <p className="text-[14.5px] leading-[1.6] text-ink-2">
                {person.conflicts}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="person-contributions-heading"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">
              {isReviewer ? "Clinical sign-offs" : "Published work"}
            </p>
            <h2
              id="person-contributions-heading"
              className="heading-section mt-2"
            >
              {isReviewer ? "Pages medically reviewed" : "Pages authored"}
            </h2>
          </div>
          <span
            data-testid="person-contribution-count"
            className="font-mono text-[12.5px] text-eyebrow tabular-nums"
          >
            {contributions.length}{" "}
            {contributions.length === 1 ? "published page" : "published pages"}
          </span>
        </div>

        {contributions.length > 0 ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {contributions.map((item) => {
              const formattedDate = formatDisplayDate(item.date);
              return (
                <li key={`${item.kind}-${item.slug}`}>
                  <Link
                    href={item.href}
                    className="group card-interactive flex h-full flex-col justify-between p-4 sm:p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-primary">
                          {item.kindLabel}
                        </span>
                        {formattedDate ? (
                          <span className="font-mono text-[11.5px] text-eyebrow">
                            {isReviewer ? "Reviewed" : "Updated"} {formattedDate}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 font-serif text-[20px] leading-[1.22] text-ink transition-colors group-hover:text-primary">
                        {item.title}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                      Read page
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="card-surface p-6 text-[15px] leading-[1.6] text-body">
            <p className="flex items-start gap-2.5">
              <FileText
                className="mt-0.5 h-4.5 w-4.5 shrink-0 text-eyebrow"
                aria-hidden="true"
              />
              <span>
                {isReviewer
                  ? "No published health pages have been signed off under this profile yet."
                  : "No published pages are individually linked to this profile yet."}
              </span>
            </p>
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/editorial-policy" className="btn btn-light btn-sm">
          Editorial policy
        </Link>
        <Link href="/methodology" className="btn btn-light btn-sm">
          Evidence methodology
        </Link>
        <Link href="/reviewers" className="btn btn-light btn-sm">
          All reviewers &amp; authors
        </Link>
      </div>
    </PageShell>
  );
}
