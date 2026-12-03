import type { ReferenceItem } from "@/components/site/references-list";
import type { TocItem } from "@/components/site/sticky-toc";
import type {
  PostDetailDTO,
  PostSummaryDTO,
  StudyDTO,
} from "@/lib/data/types";
import { extractMarkdownToc } from "@/lib/markdown/index";
import type { MarkdownCitationTarget } from "@/lib/markdown/plugins";
import type { PostType } from "@/lib/schemas/index";

export const NEWS_EMPTY_STATE = {
  heading: "No news updates published yet",
  body: "We publish dated updates only when primary regulatory notices change or major peer-reviewed human trials report. Check the legal-status tracker for dated status checks, or join the monthly brief below.",
} as const;

export function getPostBasePath(type: PostType): "/guides" | "/news" {
  return type === "news" ? "/news" : "/guides";
}

export function getPostCollectionLabel(type: PostType): string {
  return type === "news" ? "News" : "Guides";
}

export function getPostEyebrowLabel(type: PostType): string {
  return type === "news" ? "News & regulatory updates" : "Evergreen guide";
}

export function isPostFeedEmpty(posts: readonly PostSummaryDTO[]): boolean {
  return posts.length === 0;
}

export function buildPostReferences(
  studies: readonly StudyDTO[],
): ReferenceItem[] {
  return studies.map((study) => ({
    id: study.slug,
    authors: study.authors ?? study.shortName ?? "Primary study",
    title: study.title,
    source: study.journal ?? "Peer-reviewed publication",
    year: study.year,
    pmid: study.pmid ?? undefined,
    doi: study.doi ?? undefined,
    url: study.url,
  }));
}

export function buildPostCitationTargets(
  studies: readonly StudyDTO[],
  references: readonly ReferenceItem[],
): MarkdownCitationTarget[] {
  const indexById = new Map<string, number>();
  references.forEach((ref, idx) => {
    indexById.set(ref.id, idx + 1);
  });

  const targets: MarkdownCitationTarget[] = [];
  for (const study of studies) {
    const index = indexById.get(study.slug);
    if (!index) continue;
    targets.push({
      id: study.slug,
      index,
      slug: study.slug,
      pmid: study.pmid,
      doi: study.doi,
      label: `${study.shortName ?? study.title} (${study.year})`,
    });
  }
  return targets;
}

export function buildPostToc(
  post: PostDetailDTO,
  options: {
    hasRelated: boolean;
    referencesCount: number;
  },
): TocItem[] {
  const toc: TocItem[] = [];

  if (post.keyTakeaways.length > 0) {
    toc.push({ id: "tldr", label: "TL;DR" });
  }

  for (const heading of extractMarkdownToc(post.body, 2)) {
    if (!toc.some((item) => item.id === heading.id)) {
      toc.push(heading);
    }
  }

  if (options.hasRelated) {
    toc.push({ id: "related-reading", label: "Related reading & tools" });
  }

  if (post.faqs.length > 0) {
    toc.push({ id: "faq", label: "FAQ" });
  }

  if (options.referencesCount > 0) {
    toc.push({ id: "references", label: "References" });
  }

  return toc;
}
