import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  FileText,
  Flag,
  FlaskConical,
  Home,
  ShieldCheck,
  Target,
} from "lucide-react";
import { SearchCombobox } from "@/components/site/search-combobox";

const POPULAR_DESTINATIONS = [
  {
    title: "Peptide index",
    description: "Browse A–Z profiles with evidence grades and legal status.",
    href: "/peptides",
    Icon: FlaskConical,
  },
  {
    title: "Browse by category",
    description: "Peptides grouped by category, approved medicines listed first.",
    href: "/categories",
    Icon: Target,
  },
  {
    title: "Reconstitution calculator",
    description: "Convert vial mg, water mL, and target dose to syringe units.",
    href: "/tools/reconstitution-calculator",
    Icon: Calculator,
  },
  {
    title: "Legal-status tracker",
    description: "Filter primary regulatory status records and dated changes.",
    href: "/tools/legal-status",
    Icon: ShieldCheck,
  },
  {
    title: "Glossary",
    description: "Plain-English definitions of peptide and lab terminology.",
    href: "/glossary",
    Icon: BookOpen,
  },
  {
    title: "Guides",
    description: "Step-by-step explainers on dosing maths, storage, and rules.",
    href: "/guides",
    Icon: FileText,
  },
] as const;

export function NotFoundContent() {
  return (
    <section className="py-12 sm:py-20">
      <div className="wrap space-y-10">
        <div className="max-w-2xl space-y-4">
          <p className="eyebrow">404 · Page not found</p>
          <h1 className="heading-page">We could not find that page.</h1>
          <p className="lede max-w-[58ch]">
            The address may contain a typo, or the page may have moved or not
            been published yet. Search the site below or jump straight to a
            popular section.
          </p>

          <div className="pt-2 max-w-[560px]">
            <SearchCombobox
              id="not-found-search"
              label="Search My Peptide Guide"
              placeholder="Search peptides, glossary terms, or guides…"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/" className="btn btn-dark btn-sm">
              <Home className="h-4 w-4" aria-hidden="true" />
              Back to home
            </Link>
            <Link href="/contact?type=error" className="btn btn-light btn-sm">
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              Report a broken link
            </Link>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="heading-sub">Popular links</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR_DESTINATIONS.map(({ title, description, href, Icon }) => (
              <Link
                key={href}
                href={href}
                className="group card-interactive flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className="h-4.5 w-4.5 text-primary"
                      aria-hidden="true"
                    />
                    <p className="font-serif text-[20px] leading-[1.2] text-ink transition-colors group-hover:text-primary">
                      {title}
                    </p>
                  </div>
                  <p className="mt-2 text-[14.5px] leading-[1.55] text-body">
                    {description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary">
                  Open section
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
