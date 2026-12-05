import type { MetadataRoute } from "next";

import { getAlternativesSlugs } from "@/lib/data/alternatives";
import {
  getCostExplainerSlugs,
  getPerVialPageSlugs,
  getPublishedBlendSlugs,
  getPublishedComparisonSlugs,
  getPublishedGlossarySlugs,
  getPublishedGoalSlugs,
  getPublishedPersonSlugs,
  getPublishedPeptideSlugs,
  getPublishedPostSlugs,
} from "@/lib/data/index";
import { getResearchSummarySlugs } from "@/lib/data/research";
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
    getPerVialPageSlugs(),
    getPublishedPersonSlugs("author"),
    getPublishedPersonSlugs("reviewer"),
  ]);

  const paths = [
    ...STATIC_PATHS,
    ...peptides.map((s) => `/peptides/${s}`),
    ...alternatives.map((s) => `/peptides/${s}/alternatives`),
    ...costs.map((s) => `/peptides/${s}/cost`),
    ...blends.map((s) => `/peptides/blends/${s}`),
    ...categories.map((s) => `/categories/${s}`),
    ...comparisons.map((s) => `/compare/${s}`),
    ...research.map((s) => `/research/${s}`),
    ...guides.map((s) => `/guides/${s}`),
    ...news.map((s) => `/news/${s}`),
    ...glossary.map((s) => `/glossary/${s}`),
    ...vials.map((s) => `/tools/reconstitution-calculator/${s}`),
    ...authors.map((s) => `/authors/${s}`),
    ...reviewers.map((s) => `/reviewers/${s}`),
  ];

  return [...new Set(paths)].map((path) => ({ url: absoluteUrl(path) }));
}
