import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NewsFeed } from "@/components/site/news-feed";

describe("NewsFeed component", () => {
  it("renders an honest empty state when no news posts are published yet", () => {
    const html = renderToStaticMarkup(<NewsFeed posts={[]} />);
    expect(html).toContain('data-testid="news-empty-state"');
    expect(html).toContain("No news updates published yet");
    expect(html).toContain("/tools/legal-status");
    expect(html).toContain("/guides");
  });

  it("renders published news entries with dates, read time, and links", () => {
    const html = renderToStaticMarkup(
      <NewsFeed
        posts={[
          {
            id: "n1",
            title: "HHS draft 503A policy update",
            slug: "hhs-draft-503a-policy",
            type: "news",
            dek: "Primary-source breakdown of the draft notice.",
            coverImage: null,
            publishedAt: "2026-10-30T00:00:00.000Z",
            updatedAt: "2026-12-02T00:00:00.000Z",
            author: null,
            reviewer: null,
            lastReviewed: null,
            readingTimeMinutes: 3,
            sample: true,
          },
        ]}
      />,
    );

    expect(html).toContain('data-testid="news-feed-list"');
    expect(html).toContain("HHS draft 503A policy update");
    expect(html).toContain("Published 30 Oct 2026");
    expect(html).toContain("3 min read");
    expect(html).toContain("/news/hhs-draft-503a-policy");
  });
});
