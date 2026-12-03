/**
 * Pure, client-safe logic for the peptide browser on `/peptides` and on each
 * category page (`/categories/{slug}`). No database or Zod imports: the filter
 * island imports this file, so it must stay small.
 */
import {
  EVIDENCE_GRADES,
  LEGAL_STATUSES,
  type EvidenceGrade,
  type LegalStatus,
} from "@/lib/schemas/constants";

export interface CatalogCategoryRef {
  slug: string;
  name: string;
}

/** One peptide as the browser needs it. Built on the server from published data. */
export interface CatalogItem {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
  /** Compound class label stored on the peptide, e.g. "GLP-1 & metabolic". */
  peptideClass: string;
  isPeptide: boolean;
  summary: string;
  evidenceGrade: EvidenceGrade;
  legalStatus: LegalStatus;
  /** First listed route, trimmed to its plain name ("Subcutaneous injection"). */
  route: string;
  /** True when the first route is taken by mouth; picks the thumbnail shape. */
  oral: boolean;
  popularRank: number | null;
  /** Published categories (goal hubs) that list this peptide, in display order. */
  categories: CatalogCategoryRef[];
  /** Pre-filled reconstitution calculator link, or null when no preset exists. */
  calculatorHref: string | null;
}

export const CATALOG_SORTS = [
  { value: "approved-first", label: "Approved first" },
  { value: "name", label: "Name, A to Z" },
  { value: "evidence", label: "Strongest evidence" },
  { value: "popular", label: "Popular" },
] as const;

export type CatalogSort = (typeof CATALOG_SORTS)[number]["value"];

export interface CatalogFilterState {
  query: string;
  categories: string[];
  classes: string[];
  grades: EvidenceGrade[];
  statuses: LegalStatus[];
  sort: CatalogSort;
}

export type CatalogFacet = "categories" | "classes" | "grades" | "statuses";

export function createCatalogFilters(
  sort: CatalogSort = "approved-first",
): CatalogFilterState {
  return {
    query: "",
    categories: [],
    classes: [],
    grades: [],
    statuses: [],
    sort,
  };
}

const STATUS_RANK: Record<LegalStatus, number> = Object.fromEntries(
  LEGAL_STATUSES.map((status, index) => [status, index]),
) as Record<LegalStatus, number>;

const GRADE_RANK: Record<EvidenceGrade, number> = Object.fromEntries(
  EVIDENCE_GRADES.map((grade, index) => [grade, index]),
) as Record<EvidenceGrade, number>;

function byName(a: CatalogItem, b: CatalogItem): number {
  return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
}

/** Returns a new array; never mutates the input. */
export function sortCatalog(
  items: readonly CatalogItem[],
  sort: CatalogSort,
): CatalogItem[] {
  const list = [...items];
  switch (sort) {
    case "name":
      return list.sort(byName);
    case "evidence":
      return list.sort(
        (a, b) =>
          GRADE_RANK[a.evidenceGrade] - GRADE_RANK[b.evidenceGrade] ||
          STATUS_RANK[a.legalStatus] - STATUS_RANK[b.legalStatus] ||
          byName(a, b),
      );
    case "popular":
      return list.sort((a, b) => {
        const ra = a.popularRank ?? Number.POSITIVE_INFINITY;
        const rb = b.popularRank ?? Number.POSITIVE_INFINITY;
        if (ra !== rb) return ra - rb;
        return STATUS_RANK[a.legalStatus] - STATUS_RANK[b.legalStatus] || byName(a, b);
      });
    case "approved-first":
    default:
      return list.sort(
        (a, b) =>
          STATUS_RANK[a.legalStatus] - STATUS_RANK[b.legalStatus] ||
          GRADE_RANK[a.evidenceGrade] - GRADE_RANK[b.evidenceGrade] ||
          byName(a, b),
      );
  }
}

function matchesQuery(item: CatalogItem, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [item.name, item.peptideClass, item.summary, ...item.aliases].some(
    (value) => value.toLowerCase().includes(needle),
  );
}

/**
 * Applies the text query and every facet. Values inside one facet are OR-ed,
 * facets are AND-ed. Pass `skip` to ignore one facet (used for live counts).
 */
export function filterCatalog(
  items: readonly CatalogItem[],
  state: CatalogFilterState,
  skip?: CatalogFacet,
): CatalogItem[] {
  return items.filter((item) => {
    if (!matchesQuery(item, state.query)) return false;
    if (
      skip !== "categories" &&
      state.categories.length > 0 &&
      !item.categories.some((c) => state.categories.includes(c.slug))
    ) {
      return false;
    }
    if (
      skip !== "classes" &&
      state.classes.length > 0 &&
      !state.classes.includes(item.peptideClass)
    ) {
      return false;
    }
    if (
      skip !== "grades" &&
      state.grades.length > 0 &&
      !state.grades.includes(item.evidenceGrade)
    ) {
      return false;
    }
    if (
      skip !== "statuses" &&
      state.statuses.length > 0 &&
      !state.statuses.includes(item.legalStatus)
    ) {
      return false;
    }
    return true;
  });
}

/** Filters, then sorts. */
export function applyCatalogFilters(
  items: readonly CatalogItem[],
  state: CatalogFilterState,
): CatalogItem[] {
  return sortCatalog(filterCatalog(items, state), state.sort);
}

/**
 * How many items each option of a facet would show, given every other active
 * filter. Lets the sidebar print honest counts next to each checkbox.
 */
export function countFacet(
  items: readonly CatalogItem[],
  state: CatalogFilterState,
  facet: CatalogFacet,
): Map<string, number> {
  const pool = filterCatalog(items, state, facet);
  const counts = new Map<string, number>();
  const bump = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);

  for (const item of pool) {
    switch (facet) {
      case "categories":
        item.categories.forEach((c) => bump(c.slug));
        break;
      case "classes":
        bump(item.peptideClass);
        break;
      case "grades":
        bump(item.evidenceGrade);
        break;
      case "statuses":
        bump(item.legalStatus);
        break;
    }
  }
  return counts;
}

export function hasActiveCatalogFilters(state: CatalogFilterState): boolean {
  return (
    state.query.trim().length > 0 ||
    state.categories.length > 0 ||
    state.classes.length > 0 ||
    state.grades.length > 0 ||
    state.statuses.length > 0
  );
}

/** Sorted, de-duplicated class labels present in the items. */
export function listCatalogClasses(items: readonly CatalogItem[]): string[] {
  const set = new Set<string>();
  for (const item of items) {
    const label = item.peptideClass.trim();
    if (label) set.add(label);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

/**
 * "Subcutaneous injection (unapproved; zero human trials)" -> "Subcutaneous injection".
 * Keeps the plain route name for cards; the profile keeps the full wording.
 */
export function shortRouteLabel(route: string | undefined): string {
  if (!route) return "";
  return route.split("(")[0]!.split(";")[0]!.trim();
}

export function isOralRoute(route: string | undefined): boolean {
  return /^(oral|sublingual)\b/i.test(shortRouteLabel(route));
}

/** Toggles a value in a string list, returning a new list. */
export function toggleValue<T extends string>(list: readonly T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((entry) => entry !== value)
    : [...list, value];
}
