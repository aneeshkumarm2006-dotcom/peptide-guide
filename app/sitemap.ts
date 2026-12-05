import type { MetadataRoute } from "next";

import { getAlternativesSlugs } from "@/lib/data/alternatives";
import {
  getCostExplainerSlugs,
  getPublishedBlendSlugs,
  getPublishedComparisonSlugs,
  getPublishedGlossarySlugs,
  getPublishedGoalSlugs,
  getPublishedPersonSlugs,
  getPublishedPeptideSlugs,
  getPublishedPostSlugs,
} from "@/lib/data/index";
import { getResearchSummarySlugs } from "@/lib/data/research";
import { getContentDates } from "@/lib/data/sitemap";
import { getPerVialPages } from "@/lib/data/per-vial";
import { absoluteUrl } from "@/lib/site";

// Indexable static pages. /dev/* and the noindex interaction checker stay out.
const STATIC_PATHS = [
  "/",
  "/peptides",
  "/categories",
  "/compare",
  "/research",
  "/guides",
  "/news",
  "/glossary",
  "/tools",
  "/tools/dose-calculator",
  "/tools/half-life-calculator",
  "/tools/legal-status",
  "/tools/reconstitution-calculator",
  "/tools/reconstitution-chart",
  "/tools/shelf-life-calculator",
  "/tools/unit-converter",
  "/reviewers",
  "/about",
  "/contact",
  "/faq",
  "/methodology",
  "/editorial-policy",
  "/corrections",
  "/medical-disclaimer",
  "/privacy",
  "/terms",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [
    peptides,
    alternatives,
    costs,
    blends,
    categories,
    comparisons,
    research,
    guides,
    news,
    glossary,
    vials,
    authors,
    reviewers,
    dates,
  ] = await Promise.all([
    getPublishedPeptideSlugs(),
    getAlternativesSlugs(),
    getCostExplainerSlugs(),
    getPublishedBlendSlugs(),
    getPublishedGoalSlugs(),
    getPublishedComparisonSlugs(),
    getResearchSummarySlugs(),
    getPublishedPostSlugs("guide"),
    getPublishedPostSlugs("news"),
    getPublishedGlossarySlugs(),
    getPerVialPages(),
    getPublishedPersonSlugs("author"),
    getPublishedPersonSlugs("reviewer"),
    getContentDates(),
  ]);

  // [path, lastmod] pairs; lastmod comes from the document's updatedAt.
  const entries: ReadonlyArray<readonly [string, string | undefined]> = [
    ...peptides.map((s) => [`/peptides/${s}`, dates.peptides[s]] as const),
    ...alternatives.map((s) => [`/peptides/${s}/alternatives`, dates.alternatives[s]] as const),
    ...costs.map((s) => [`/peptides/${s}/cost`, dates.peptides[s]] as const),
    ...blends.map((s) => [`/peptides/blends/${s}`, dates.blends[s]] as const),
    ...categories.map((s) => [`/categories/${s}`, dates.goals[s]] as const),
    ...comparisons.map((s) => [`/compare/${s}`, dates.comparisons[s]] as const),
    ...research.map((s) => [`/research/${s}`, dates.studies[s]] as const),
    ...guides.map((s) => [`/guides/${s}`, dates.posts[s]] as const),
    ...news.map((s) => [`/news/${s}`, dates.posts[s]] as const),
    ...glossary.map((s) => [`/glossary/${s}`, dates.glossary[s]] as const),
    ...vials.map(
      (v) => [`/tools/reconstitution-calculator/${v.slug}`, dates.peptides[v.peptideSlug]] as const,
    ),
    ...authors.map((s) => [`/authors/${s}`, dates.people[s]] as const),
    ...reviewers.map((s) => [`/reviewers/${s}`, dates.people[s]] as const),
  ];

  // A hub's list changes when any of its items does, so it takes the newest date.
  const newest = (prefix: string) =>
    entries
      .filter(([path]) => path.startsWith(prefix))
      .reduce<string | undefined>((max, [, d]) => (d && (!max || d > max) ? d : max), undefined);
  const hubDate: Record<string, string | undefined> = {
    "/": newest("/"),
    "/peptides": newest("/peptides/"),
    "/categories": newest("/categories/"),
    "/compare": newest("/compare/"),
    "/research": newest("/research/"),
    "/guides": newest("/guides/"),
    "/news": newest("/news/"),
    "/glossary": newest("/glossary/"),
    "/reviewers": newest("/reviewers/"),
  };
  const staticEntries = STATIC_PATHS.map(
    (path) => [path, hubDate[path] ?? dates.pages[path.slice(1)]] as const,
  );

  const seen = new Set<string>();
  return [...staticEntries, ...entries]
    .filter(([path]) => !seen.has(path) && seen.add(path))
    .map(([path, lastModified]) => ({
      url: absoluteUrl(path),
      ...(lastModified ? { lastModified } : {}),
    }));
}
