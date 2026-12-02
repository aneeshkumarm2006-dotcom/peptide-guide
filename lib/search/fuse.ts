import Fuse, { type IFuseOptions } from "fuse.js";
import fallbackData from "@/lib/search/fallback-index.json";
import type {
  SearchEntityType,
  SearchFallbackIndex,
  SearchIndexDocument,
  SearchResultItem,
} from "@/lib/search/types";

const FUSE_OPTIONS: IFuseOptions<SearchIndexDocument> = {
  includeScore: true,
  threshold: 0.35,
  ignoreLocation: true,
  minMatchCharLength: 2,
  keys: [
    { name: "title", weight: 0.6 },
    { name: "aliases", weight: 0.3 },
    { name: "subtitle", weight: 0.1 },
  ],
};

let cachedFuse: Fuse<SearchIndexDocument> | null = null;

function getDefaultFuse(): Fuse<SearchIndexDocument> {
  if (!cachedFuse) {
    const index = fallbackData as SearchFallbackIndex;
    cachedFuse = new Fuse(index.documents, FUSE_OPTIONS);
  }
  return cachedFuse;
}

/**
 * Searches the build-time Fuse.js fallback index (or an explicit document list
 * in unit tests). Normalizes scores to higher-is-better (0..1] to match Atlas.
 */
export function searchWithFuse(
  query: string,
  options: {
    type?: SearchEntityType;
    limit?: number;
    documents?: readonly SearchIndexDocument[];
  } = {},
): SearchResultItem[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const limit = Math.max(1, Math.min(options.limit ?? 10, 20));
  const fuse = options.documents
    ? new Fuse([...options.documents], FUSE_OPTIONS)
    : getDefaultFuse();

  const matches = fuse.search(trimmed, { limit: limit * 2 });

  const filtered = options.type
    ? matches.filter((match) => match.item.type === options.type)
    : matches;

  return filtered.slice(0, limit).map((match) => ({
    ...match.item,
    score: Number((1 - (match.score ?? 0)).toFixed(4)),
  }));
}
