import { connectToDatabase } from "@/lib/db";
import {
  GlossaryTermModel,
  PeptideModel,
  PostModel,
} from "@/lib/models/index";
import atlasIndexConfig from "@/lib/search/atlas-index.json";
import { searchWithFuse } from "@/lib/search/fuse";
import type {
  SearchEntityType,
  SearchResponsePayload,
  SearchResultItem,
} from "@/lib/search/types";
import type { EvidenceGrade, LegalStatus, PostType } from "@/lib/schemas/index";

const ATLAS_INDEX_NAME = atlasIndexConfig.indexName;

interface AtlasPeptideHit {
  slug: string;
  name: string;
  aliases?: string[];
  summary: string;
  category: string;
  evidenceGrade: EvidenceGrade;
  legalStatus: LegalStatus;
  score: number;
}

interface AtlasGlossaryHit {
  slug: string;
  term: string;
  aka?: string[];
  definition: string;
  score: number;
}

interface AtlasPostHit {
  slug: string;
  title: string;
  type: PostType;
  dek: string;
  score: number;
}

async function queryAtlasSearch(
  query: string,
  limit: number,
  typeFilter?: SearchEntityType,
): Promise<SearchResultItem[]> {
  await connectToDatabase();

  const runPeptides = !typeFilter || typeFilter === "peptide";
  const runGlossary = !typeFilter || typeFilter === "glossary";
  const runPosts = !typeFilter || typeFilter === "post";

  const [peptideHits, glossaryHits, postHits] = await Promise.all([
    runPeptides
      ? PeptideModel.aggregate<AtlasPeptideHit>([
          {
            $search: {
              index: ATLAS_INDEX_NAME,
              compound: {
                should: [
                  {
                    autocomplete: {
                      query,
                      path: "name",
                      score: { boost: { value: 3 } },
                      fuzzy: { maxEdits: 1, prefixLength: 2 },
                    },
                  },
                  {
                    autocomplete: {
                      query,
                      path: "aliases",
                      score: { boost: { value: 1.5 } },
                      fuzzy: { maxEdits: 1, prefixLength: 2 },
                    },
                  },
                ],
                minimumShouldMatch: 1,
              },
            },
          },
          { $match: { status: "published" } },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              slug: 1,
              name: 1,
              aliases: 1,
              summary: 1,
              category: 1,
              evidenceGrade: 1,
              legalStatus: 1,
              score: { $meta: "searchScore" },
            },
          },
        ])
      : Promise.resolve<AtlasPeptideHit[]>([]),

    runGlossary
      ? GlossaryTermModel.aggregate<AtlasGlossaryHit>([
          {
            $search: {
              index: ATLAS_INDEX_NAME,
              compound: {
                should: [
                  {
                    autocomplete: {
                      query,
                      path: "term",
                      score: { boost: { value: 2.5 } },
                      fuzzy: { maxEdits: 1, prefixLength: 2 },
                    },
                  },
                  {
                    autocomplete: {
                      query,
                      path: "aka",
                      score: { boost: { value: 1.5 } },
                      fuzzy: { maxEdits: 1, prefixLength: 2 },
                    },
                  },
                ],
                minimumShouldMatch: 1,
              },
            },
          },
          { $match: { status: "published" } },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              slug: 1,
              term: 1,
              aka: 1,
              definition: 1,
              score: { $meta: "searchScore" },
            },
          },
        ])
      : Promise.resolve<AtlasGlossaryHit[]>([]),

    runPosts
      ? PostModel.aggregate<AtlasPostHit>([
          {
            $search: {
              index: ATLAS_INDEX_NAME,
              autocomplete: {
                query,
                path: "title",
                fuzzy: { maxEdits: 1, prefixLength: 2 },
              },
            },
          },
          { $match: { status: "published" } },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              slug: 1,
              title: 1,
              type: 1,
              dek: 1,
              score: { $meta: "searchScore" },
            },
          },
        ])
      : Promise.resolve<AtlasPostHit[]>([]),
  ]);

  const combined: SearchResultItem[] = [
    ...peptideHits.map((hit) => ({
      type: "peptide" as const,
      slug: hit.slug,
      title: hit.name,
      aliases: hit.aliases ?? [],
      subtitle: hit.summary,
      href: `/peptides/${hit.slug}`,
      category: hit.category,
      evidenceGrade: hit.evidenceGrade,
      legalStatus: hit.legalStatus,
      score: hit.score,
    })),
    ...glossaryHits.map((hit) => ({
      type: "glossary" as const,
      slug: hit.slug,
      title: hit.term,
      aliases: hit.aka ?? [],
      subtitle: hit.definition,
      href: `/glossary/${hit.slug}`,
      score: hit.score,
    })),
    ...postHits.map((hit) => ({
      type: "post" as const,
      slug: hit.slug,
      title: hit.title,
      aliases: [],
      subtitle: hit.dek,
      href: hit.type === "news" ? `/news/${hit.slug}` : `/guides/${hit.slug}`,
      postType: hit.type,
      score: hit.score,
    })),
  ];

  return combined.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Executes autocomplete search via MongoDB Atlas Search (`$search`), falling
 * back transparently to the build-time Fuse.js JSON index if Atlas Search is
 * unavailable or unindexed.
 */
export async function executeAutocompleteSearch(
  query: string,
  options: { type?: SearchEntityType; limit?: number } = {},
): Promise<SearchResponsePayload> {
  const trimmed = query.trim();
  const limit = Math.max(1, Math.min(options.limit ?? 10, 20));

  if (!trimmed) {
    return { query: "", source: "atlas", results: [] };
  }

  try {
    const atlasResults = await queryAtlasSearch(trimmed, limit, options.type);
    if (atlasResults.length > 0) {
      return {
        query: trimmed,
        source: "atlas",
        results: atlasResults,
      };
    }

    // If Atlas returned 0 hits on a query that exists in the fallback index
    // (for example, while Atlas Search indexes are still initializing), check
    // Fuse as a resilient fallback.
    const fuseCheck = searchWithFuse(trimmed, { type: options.type, limit });
    if (fuseCheck.length > 0) {
      return {
        query: trimmed,
        source: "fuse",
        results: fuseCheck,
      };
    }

    return {
      query: trimmed,
      source: "atlas",
      results: [],
    };
  } catch {
    return {
      query: trimmed,
      source: "fuse",
      results: searchWithFuse(trimmed, { type: options.type, limit }),
    };
  }
}
