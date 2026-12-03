import Link from "next/link";
import { ArrowRight, Clock, Newspaper, ShieldCheck } from "lucide-react";
import { formatDisplayDate, type PostSummaryDTO } from "@/lib/data/index";
import { NEWS_EMPTY_STATE } from "@/lib/posts/post-helpers";

export interface NewsFeedProps {
  posts: readonly PostSummaryDTO[];
}

/**
 * Renders the chronological news feed or an honest empty state when no news
 * briefs are published yet (Stage 6 requirement).
 */
export function NewsFeed({ posts }: NewsFeedProps) {
  if (posts.length === 0) {
    return (
      <section
        data-testid="news-empty-state"
        aria-labelledby="news-empty-heading"
        className="card-surface p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center gap-2.5 text-primary">
          <Newspaper className="h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="eyebrow text-primary">Updates status</p>
        </div>
        <h2
          id="news-empty-heading"
          className="font-serif text-[26px] font-normal leading-[1.2] tracking-[-0.02em] text-ink"
        >
          {NEWS_EMPTY_STATE.heading}
        </h2>
        <p className="prose-measure text-[15.5px] leading-[1.65] text-body">
          {NEWS_EMPTY_STATE.body}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/tools/legal-status" className="btn btn-dark btn-sm">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Open legal-status tracker
          </Link>
          <Link href="/guides" className="btn btn-light btn-sm">
            Browse evergreen guides
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4" data-testid="news-feed-list">
      {posts.map((post) => {
        const publishedLabel = formatDisplayDate(post.publishedAt);
        const updatedLabel = formatDisplayDate(post.updatedAt);

        return (
          <article key={post.id}>
            <Link
              href={`/news/${post.slug}`}
              className="group card-interactive block p-5 sm:p-7"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12px] text-eyebrow">
                <span className="uppercase tracking-[0.1em] text-primary">
                  Regulatory &amp; research brief
                </span>
                {publishedLabel ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <time dateTime={post.publishedAt?.slice(0, 10)}>
                      Published {publishedLabel}
                    </time>
                  </>
                ) : null}
                {updatedLabel && updatedLabel !== publishedLabel ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <time dateTime={post.updatedAt.slice(0, 10)}>
                      Updated {updatedLabel}
                    </time>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {post.readingTimeMinutes} min read
                </span>
              </div>

              <h2 className="mt-3 font-serif text-[24px] font-normal leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary sm:text-[28px]">
                {post.title}
              </h2>

              <p className="mt-2.5 max-w-[68ch] text-[15.5px] leading-[1.6] text-body">
                {post.dek}
              </p>

              <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-primary">
                Read update
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          </article>
        );
      })}
    </div>
  );
}
