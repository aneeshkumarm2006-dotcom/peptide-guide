import { describe, expect, it } from "vitest";
import type { PostDetailDTO, StudyDTO } from "@/lib/data/types";
import {
  buildPostCitationTargets,
  buildPostReferences,
  buildPostToc,
  getPostBasePath,
  getPostCollectionLabel,
  isPostFeedEmpty,
  NEWS_EMPTY_STATE,
} from "@/lib/posts/post-helpers";

const SAMPLE_STUDY: StudyDTO = {
  id: "s1",
  slug: "step-1-wilding-2021",
  title: "Once-Weekly Semaglutide in Adults with Overweight or Obesity",
  shortName: "STEP 1",
  authors: "Wilding JPH et al.",
  journal: "N Engl J Med",
  year: 2021,
  type: "RCT",
  sampleSize: "1,961",
  finding: "-14.9% mean weight change.",
  pmid: "33567185",
  doi: "10.1056/NEJMoa2032183",
  sample: true,
};

describe("post-helpers", () => {
  it("resolves guide vs news routes, labels, and honest empty-state copy", () => {
    expect(getPostBasePath("guide")).toBe("/guides");
    expect(getPostBasePath("news")).toBe("/news");
    expect(getPostCollectionLabel("guide")).toBe("Guides");
    expect(getPostCollectionLabel("news")).toBe("News");

    expect(isPostFeedEmpty([])).toBe(true);
    expect(NEWS_EMPTY_STATE.heading).toContain("No news updates");
  });

  it("builds post references, inline citation targets, and TOC including TL;DR", () => {
    const refs = buildPostReferences([SAMPLE_STUDY]);
    expect(refs).toHaveLength(1);
    expect(refs[0]?.id).toBe("step-1-wilding-2021");

    const targets = buildPostCitationTargets([SAMPLE_STUDY], refs);
    expect(targets).toEqual([
      {
        id: "step-1-wilding-2021",
        index: 1,
        slug: "step-1-wilding-2021",
        pmid: "33567185",
        doi: "10.1056/NEJMoa2032183",
        label: "STEP 1 (2021)",
      },
    ]);

    const post: PostDetailDTO = {
      id: "p1",
      title: "What 503A vs 503B means",
      slug: "what-503a-vs-503b-means",
      type: "guide",
      dek: "Plain-English guide to compounding pathways.",
      coverImage: null,
      publishedAt: "2026-12-02T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
      author: null,
      reviewer: null,
      lastReviewed: null,
      readingTimeMinutes: 4,
      sample: true,
      keyTakeaways: ["Key takeaway 1"],
      body: "## Patient-specific 503A\n\nCopy.\n\n## Outsourcing facilities (503B)\n\nCopy.",
      relatedPeptides: [],
      relatedPosts: [],
      faqs: [{ question: "Q?", answer: "A." }],
      studies: [SAMPLE_STUDY],
    };

    const toc = buildPostToc(post, {
      hasRelated: true,
      referencesCount: refs.length,
    });
    expect(toc.map((t) => t.id)).toEqual([
      "tldr",
      "patient-specific-503a",
      "outsourcing-facilities-503b",
      "related-reading",
      "faq",
      "references",
    ]);
  });
});
