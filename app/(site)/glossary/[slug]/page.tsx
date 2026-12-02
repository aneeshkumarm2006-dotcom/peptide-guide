import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaqAccordion } from "@/components/site/faq-accordion";
import { PageShell } from "@/components/site/page-shell";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  getGlossaryTermBySlug,
  getPublishedGlossarySlugs,
} from "@/lib/data/index";
import { extractMarkdownToc, MarkdownContent } from "@/lib/markdown/index";
import { SITE_NAME } from "@/lib/site";

export const ensureStatic = "navigation";

interface GlossaryTermPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const slugs = await getPublishedGlossarySlugs();
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
    }
  } catch {
    // Allow build when MongoDB is unavailable during static analysis.
  }
  return [{ slug: "reconstitution" }];
}

export async function generateMetadata({
  params,
}: GlossaryTermPageProps): Promise<Metadata> {
  const { slug } = await params;
  const term = await getGlossaryTermBySlug(slug);
  if (!term) {
    return {
      title: `Glossary term not found | ${SITE_NAME}`,
    };
  }
  return {
    title: `${term.term} | Glossary | ${SITE_NAME}`,
    description: term.metaDescription ?? term.definition,
  };
}

export default async function GlossaryTermPage({
  params,
}: GlossaryTermPageProps) {
  const { slug } = await params;
  const [term, autoLinks] = await Promise.all([
    getGlossaryTermBySlug(slug),
    getAutoLinkCatalog(),
  ]);

  if (!term) {
    notFound();
  }

  const toc = extractMarkdownToc(term.body, 2);

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Glossary", href: "/glossary" },
        { label: term.term },
      ]}
      eyebrow="Glossary"
      title={term.term}
      subtitle={term.definition}
      variant="health"
      author={term.author}
      reviewer={term.reviewer}
      lastReviewed={formatDisplayDate(term.lastReviewed) ?? undefined}
      lastUpdated={formatDisplayDate(term.updatedAt) ?? undefined}
      toc={toc}
      currentPath={`/glossary/${term.slug}`}
    >
      {term.aka.length > 0 ? (
        <p className="font-mono text-[12.5px] text-eyebrow">
          Also known as: {term.aka.join(", ")}
        </p>
      ) : null}

      {term.workedExample ? (
        <section className="card-surface p-5 sm:p-6">
          <p className="eyebrow text-primary">Worked example</p>
          <p className="mt-2 prose-measure text-[15.5px] leading-[1.62] text-ink-2">
            {term.workedExample}
          </p>
        </section>
      ) : null}

      <div className="card-surface p-5 sm:p-6">
        <MarkdownContent
          source={term.body}
          autoLinks={autoLinks}
          currentEntity={{ type: "glossary", slug: term.slug }}
        />
      </div>

      {term.faqs.length > 0 ? (
        <section className="card-surface p-5 sm:p-6">
          <p className="eyebrow mb-2">Common questions</p>
          <FaqAccordion items={term.faqs} />
        </section>
      ) : null}

      {term.related.length > 0 ? (
        <section className="card-surface p-5 sm:p-6 space-y-3">
          <h2 className="heading-sub">Related glossary terms</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {term.related.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-border-subtle bg-paper/60 p-3.5"
              >
                <Link
                  href={`/glossary/${item.slug}`}
                  prefetch={false}
                  className="font-medium text-primary hover:underline"
                >
                  {item.term}
                </Link>
                <p className="mt-1 text-[13.5px] text-body">
                  {item.definition}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PageShell>
  );
}
