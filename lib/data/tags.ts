/**
 * Central cache tag definitions for Next.js 16 `'use cache'` (`cacheTag`)
 * and on-demand invalidation (`revalidateTag` / `updateTag`).
 */
export const CACHE_TAGS = {
  peptides: "peptides",
  peptide: (slug: string) => `peptide:${slug}`,
  blends: "blends",
  blend: (slug: string) => `blend:${slug}`,
  goals: "goals",
  goal: (slug: string) => `goal:${slug}`,
  comparisons: "comparisons",
  comparison: (slug: string) => `comparison:${slug}`,
  studies: "studies",
  regulatory: "regulatory",
  regulatoryEntry: (slug: string) => `regulatory:${slug}`,
  people: "people",
  person: (slug: string) => `person:${slug}`,
  glossary: "glossary",
  glossaryTerm: (slug: string) => `glossary:${slug}`,
  posts: "posts",
  post: (slug: string) => `post:${slug}`,
  pages: "pages",
  page: (slug: string) => `page:${slug}`,
  corrections: "corrections",
  redirects: "redirects",
  stats: "stats",
  autolink: "autolink",
  search: "search",
} as const;
