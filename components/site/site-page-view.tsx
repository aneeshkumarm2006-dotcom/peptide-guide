import type { ReactNode } from "react";
import { Calendar } from "lucide-react";
import type { BreadcrumbItem } from "@/components/site/breadcrumb";
import { FaqAccordion } from "@/components/site/faq-accordion";
import { PageShell } from "@/components/site/page-shell";
import type { TocItem } from "@/components/site/sticky-toc";
import {
  formatDisplayDate,
  getAutoLinkCatalog,
  type SitePageDTO,
} from "@/lib/data/index";
import { MarkdownContent, extractMarkdownToc } from "@/lib/markdown/index";

export interface SitePageViewProps {
  page: SitePageDTO;
  currentPath: string;
  breadcrumbs?: readonly BreadcrumbItem[];
  beforeBody?: ReactNode;
  afterBody?: ReactNode;
  extraTocItems?: readonly TocItem[];
  hideToc?: boolean;
}

/**
 * Shared static editorial template for trust, legal, and utility pages stored in
 * the `pages` collection (seeded from `content-seed/pages/*.md` and editable in
 * `/admin/pages`). Never renders internal editorial/legal review flags.
 */
export async function SitePageView({
  page,
  currentPath,
  breadcrumbs,
  beforeBody,
  afterBody,
  extraTocItems = [],
  hideToc = false,
}: SitePageViewProps) {
  const autoLinks = await getAutoLinkCatalog();
  const updatedLabel = formatDisplayDate(page.updatedAt);

  const mdToc = hideToc ? [] : extractMarkdownToc(page.body, 2);
  const toc: TocItem[] = hideToc
    ? []
    : [
        ...extraTocItems,
        ...mdToc,
        ...(page.faqs.length > 0
          ? [{ id: "faq", label: "Frequently asked questions" }]
          : []),
      ];

  const resolvedBreadcrumbs: readonly BreadcrumbItem[] = breadcrumbs ?? [
    { label: "Home", href: "/" },
    { label: page.title },
  ];

  return (
    <PageShell
      breadcrumbs={resolvedBreadcrumbs}
      eyebrow={page.eyebrow}
      title={page.title}
      subtitle={page.subtitle}
      headerMeta={
        updatedLabel ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <time dateTime={page.updatedAt.slice(0, 10)}>
              Updated {updatedLabel}
            </time>
          </span>
        ) : undefined
      }
      toc={toc.length > 1 ? toc : undefined}
      currentPath={currentPath}
    >
      {beforeBody}

      <div className="card-surface p-5 sm:p-7">
        <MarkdownContent source={page.body} autoLinks={autoLinks} />
      </div>

      {page.faqs.length > 0 ? (
        <section
          id="faq"
          aria-labelledby="page-faq-heading"
          className="scroll-mt-24 space-y-4"
        >
          <div>
            <p className="eyebrow">Common questions</p>
            <h2 id="page-faq-heading" className="heading-section mt-2">
              Questions &amp; answers
            </h2>
          </div>
          <div className="card-surface px-5 py-2 sm:px-6">
            <FaqAccordion items={page.faqs} />
          </div>
        </section>
      ) : null}

      {afterBody}
    </PageShell>
  );
}
