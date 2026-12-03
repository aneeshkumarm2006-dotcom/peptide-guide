import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { NewsNewsletterBox } from "@/components/newsletter/news-newsletter-box";
import { NewsFeed } from "@/components/site/news-feed";
import { PageShell } from "@/components/site/page-shell";
import {
  formatUpdatedLabel,
  getPublishedPosts,
  getSiteStats,
} from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Peptide News & Regulatory Updates",
  description:
    "Dated regulatory notices, compounding policy changes, and major peer-reviewed human trial updates traced directly to primary sources.",
  alternates: {
    canonical: absoluteUrl("/news"),
  },
};

export default async function NewsIndexPage() {
  const [posts, stats] = await Promise.all([
    getPublishedPosts("news"),
    getSiteStats(),
  ]);

  const updatedLabel = formatUpdatedLabel(
    stats.latestRegulatoryCheckedDate ?? stats.latestUpdatedAt,
  );

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "News" },
      ]}
      eyebrow="Updates & notices"
      title="Regulatory updates & research news"
      subtitle="Dated briefs on compounding rules, enforcement notices, and published human clinical trials — linked directly to primary records."
      headerMeta={
        <>
          <span
            data-testid="news-total-count"
            className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-[12px] text-ink-2 tabular-nums"
          >
            {posts.length} {posts.length === 1 ? "update" : "updates"}
          </span>
          {updatedLabel ? (
            <span className="inline-flex items-center rounded-full border border-border bg-paper-2 px-3 py-1 font-mono text-[12px] text-eyebrow">
              {updatedLabel}
            </span>
          ) : null}
          <Link
            href="/tools/legal-status"
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-secondary px-3 py-1 font-mono text-[12px] font-medium text-primary transition-colors hover:bg-primary/10"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Legal-status tracker
          </Link>
        </>
      }
      currentPath="/news"
    >
      <NewsFeed posts={posts} />

      {/* Permanent monthly newsletter sign-up box (UI only in S6b; wired in Stage 7) */}
      <NewsNewsletterBox />
    </PageShell>
  );
}
