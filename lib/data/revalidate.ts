import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/data/tags";
import { clearProxyRedirectCache } from "@/lib/redirects/proxy-cache";
import type { PostType } from "@/lib/schemas/index";

export interface RevalidateOptions {
  /**
   * Set to `true` inside Server Actions for immediate read-your-own-writes
   * invalidation via Next 16 `updateTag`. Leave `false` (default) for Route
   * Handlers / background invalidation using `revalidateTag(tag, "max")`.
   */
  immediate?: boolean;
}

function invalidateTags(
  tags: readonly string[],
  options?: RevalidateOptions,
): void {
  const uniqueTags = new Set(tags);
  for (const tag of uniqueTags) {
    if (options?.immediate) {
      updateTag(tag);
    } else {
      revalidateTag(tag, "max");
    }
  }
  // Every content save can add, remove or re-date a URL.
  revalidatePath("/sitemap.xml");
  revalidatePath("/llms.txt");
}

export function revalidatePeptide(
  slug: string,
  options?: RevalidateOptions,
): void {
  invalidateTags(
    [
      CACHE_TAGS.peptides,
      CACHE_TAGS.peptide(slug),
      CACHE_TAGS.goals,
      CACHE_TAGS.comparisons,
      CACHE_TAGS.blends,
      CACHE_TAGS.regulatory,
      CACHE_TAGS.stats,
      CACHE_TAGS.autolink,
      CACHE_TAGS.search,
    ],
    options,
  );
  revalidatePath("/");
  revalidatePath("/peptides");
  revalidatePath(`/peptides/${slug}`);
  // Pages built from the same peptide record: cost explainer, tools, per-vial pages.
  revalidatePath(`/peptides/${slug}/cost`);
  revalidatePath("/tools");
  revalidatePath("/tools/reconstitution-calculator");
  revalidatePath("/tools/half-life-calculator");
  revalidatePath("/tools/shelf-life-calculator");
  revalidatePath("/tools/reconstitution-calculator/[vial]", "page");
}

export function revalidateBlend(
  slug: string,
  options?: RevalidateOptions,
): void {
  invalidateTags([CACHE_TAGS.blends, CACHE_TAGS.blend(slug)], options);
  revalidatePath(`/peptides/blends/${slug}`);
  revalidatePath("/tools/reconstitution-calculator");
}

export function revalidateGoal(
  slug: string,
  options?: RevalidateOptions,
): void {
  invalidateTags(
    [CACHE_TAGS.goals, CACHE_TAGS.goal(slug), CACHE_TAGS.stats],
    options,
  );
  revalidatePath("/");
  revalidatePath("/categories");
  revalidatePath(`/categories/${slug}`);
}

export function revalidateComparison(
  slug: string,
  options?: RevalidateOptions,
): void {
  invalidateTags(
    [
      CACHE_TAGS.comparisons,
      CACHE_TAGS.comparison(slug),
      CACHE_TAGS.redirects,
      CACHE_TAGS.stats,
    ],
    options,
  );
  revalidatePath("/");
  revalidatePath("/compare");
  revalidatePath(`/compare/${slug}`);
  revalidatePath("/api/internal/redirects");
  clearProxyRedirectCache();
}

export function revalidateStudy(
  peptideSlugs: readonly string[] = [],
  options?: RevalidateOptions,
): void {
  invalidateTags(
    [
      CACHE_TAGS.studies,
      CACHE_TAGS.peptides,
      ...peptideSlugs.map((slug) => CACHE_TAGS.peptide(slug)),
    ],
    options,
  );
  for (const slug of peptideSlugs) {
    revalidatePath(`/peptides/${slug}`);
  }
}

export function revalidateRegulatory(
  peptideSlug?: string,
  options?: RevalidateOptions,
): void {
  const tags: string[] = [
    CACHE_TAGS.regulatory,
    CACHE_TAGS.peptides,
    CACHE_TAGS.stats,
  ];
  if (peptideSlug) {
    tags.push(
      CACHE_TAGS.regulatoryEntry(peptideSlug),
      CACHE_TAGS.peptide(peptideSlug),
    );
  }
  invalidateTags(tags, options);
  revalidatePath("/");
  revalidatePath("/tools/legal-status");
  if (peptideSlug) {
    revalidatePath(`/peptides/${peptideSlug}`);
  }
}

export function revalidatePerson(
  slug: string,
  options?: RevalidateOptions,
): void {
  invalidateTags(
    [
      CACHE_TAGS.people,
      CACHE_TAGS.person(slug),
      CACHE_TAGS.peptides,
      CACHE_TAGS.posts,
      CACHE_TAGS.goals,
      CACHE_TAGS.comparisons,
    ],
    options,
  );
  revalidatePath("/reviewers");
  revalidatePath(`/reviewers/${slug}`);
  revalidatePath(`/authors/${slug}`);
}

export function revalidateGlossaryTerm(
  slug: string,
  options?: RevalidateOptions,
): void {
  invalidateTags(
    [
      CACHE_TAGS.glossary,
      CACHE_TAGS.glossaryTerm(slug),
      CACHE_TAGS.stats,
      CACHE_TAGS.autolink,
      CACHE_TAGS.search,
    ],
    options,
  );
  revalidatePath("/glossary");
  revalidatePath(`/glossary/${slug}`);
}

export function revalidatePost(
  type: PostType,
  slug: string,
  options?: RevalidateOptions,
): void {
  invalidateTags(
    [
      CACHE_TAGS.posts,
      CACHE_TAGS.post(slug),
      CACHE_TAGS.stats,
      CACHE_TAGS.search,
    ],
    options,
  );
  revalidatePath("/");
  const base = type === "news" ? "/news" : "/guides";
  revalidatePath(base);
  revalidatePath(`${base}/${slug}`);
}

export function revalidateSitePage(
  slug: string,
  options?: RevalidateOptions,
): void {
  invalidateTags([CACHE_TAGS.pages, CACHE_TAGS.page(slug)], options);
  revalidatePath(`/${slug}`);
}

export function revalidateCorrections(options?: RevalidateOptions): void {
  invalidateTags([CACHE_TAGS.corrections], options);
  revalidatePath("/corrections");
}

export function revalidateRedirects(options?: RevalidateOptions): void {
  invalidateTags([CACHE_TAGS.redirects], options);
  revalidatePath("/api/internal/redirects");
  clearProxyRedirectCache();
}
