import { describe, expect, it } from "vitest";
import {
  applyCatalogFilters,
  countFacet,
  createCatalogFilters,
  filterCatalog,
  hasActiveCatalogFilters,
  isOralRoute,
  listCatalogClasses,
  shortRouteLabel,
  sortCatalog,
  toggleValue,
  type CatalogItem,
} from "@/lib/peptides/catalog";

function item(overrides: Partial<CatalogItem> & Pick<CatalogItem, "id" | "name">): CatalogItem {
  return {
    slug: overrides.name.toLowerCase(),
    aliases: [],
    peptideClass: "Growth hormone",
    isPeptide: true,
    summary: "",
    evidenceGrade: "C",
    legalStatus: "research-only",
    route: "Subcutaneous injection",
    oral: false,
    popularRank: null,
    categories: [],
    calculatorHref: null,
    ...overrides,
  };
}

const ITEMS: CatalogItem[] = [
  item({
    id: "1",
    name: "Semaglutide",
    aliases: ["Ozempic"],
    peptideClass: "GLP-1 & metabolic",
    evidenceGrade: "A",
    legalStatus: "approved",
    popularRank: 1,
    categories: [{ slug: "weight-loss", name: "Weight loss" }],
  }),
  item({
    id: "2",
    name: "BPC-157",
    peptideClass: "Healing & recovery",
    evidenceGrade: "D",
    legalStatus: "research-only",
    popularRank: 3,
    categories: [
      { slug: "injury-recovery-and-healing", name: "Injury recovery & healing" },
      { slug: "gut-health", name: "Gut health" },
    ],
  }),
  item({
    id: "3",
    name: "Ipamorelin",
    evidenceGrade: "C",
    legalStatus: "restricted",
    popularRank: 2,
    categories: [{ slug: "growth-hormone-support", name: "Growth hormone support" }],
  }),
  item({
    id: "4",
    name: "Sermorelin",
    evidenceGrade: "B",
    legalStatus: "compoundable",
    categories: [
      { slug: "growth-hormone-support", name: "Growth hormone support" },
      { slug: "sleep", name: "Sleep" },
    ],
  }),
  item({
    id: "5",
    name: "AOD-9604",
    peptideClass: "GLP-1 & metabolic",
    evidenceGrade: "C",
    legalStatus: "restricted",
    categories: [{ slug: "weight-loss", name: "Weight loss" }],
  }),
];

const names = (list: CatalogItem[]) => list.map((i) => i.name);

describe("sortCatalog", () => {
  it("puts approved medicines first, then by grade, then by name", () => {
    expect(names(sortCatalog(ITEMS, "approved-first"))).toEqual([
      "Semaglutide",
      "Sermorelin",
      "BPC-157",
      "AOD-9604",
      "Ipamorelin",
    ]);
  });

  it("sorts by name", () => {
    expect(names(sortCatalog(ITEMS, "name"))).toEqual([
      "AOD-9604",
      "BPC-157",
      "Ipamorelin",
      "Semaglutide",
      "Sermorelin",
    ]);
  });

  it("sorts by evidence grade, A first", () => {
    expect(names(sortCatalog(ITEMS, "evidence")).slice(0, 2)).toEqual([
      "Semaglutide",
      "Sermorelin",
    ]);
    expect(sortCatalog(ITEMS, "evidence").at(-1)?.name).toBe("BPC-157");
  });

  it("sorts ranked items first by rank, unranked after", () => {
    expect(names(sortCatalog(ITEMS, "popular")).slice(0, 3)).toEqual([
      "Semaglutide",
      "Ipamorelin",
      "BPC-157",
    ]);
  });

  it("does not mutate its input", () => {
    const before = names(ITEMS);
    sortCatalog(ITEMS, "name");
    expect(names(ITEMS)).toEqual(before);
  });
});

describe("filterCatalog", () => {
  it("returns everything with default filters", () => {
    expect(filterCatalog(ITEMS, createCatalogFilters())).toHaveLength(ITEMS.length);
  });

  it("matches the query against names and aliases", () => {
    const state = { ...createCatalogFilters(), query: "ozem" };
    expect(names(filterCatalog(ITEMS, state))).toEqual(["Semaglutide"]);
  });

  it("ORs values inside one facet and ANDs across facets", () => {
    const state = {
      ...createCatalogFilters(),
      categories: ["weight-loss", "growth-hormone-support"],
      statuses: ["restricted" as const],
    };
    expect(names(filterCatalog(ITEMS, state)).sort()).toEqual(["AOD-9604", "Ipamorelin"]);
  });

  it("filters by class and grade", () => {
    const state = {
      ...createCatalogFilters(),
      classes: ["GLP-1 & metabolic"],
      grades: ["A" as const],
    };
    expect(names(filterCatalog(ITEMS, state))).toEqual(["Semaglutide"]);
  });
});

describe("countFacet", () => {
  it("counts each option against the other active filters only", () => {
    const state = {
      ...createCatalogFilters(),
      statuses: ["restricted" as const],
    };
    const categoryCounts = countFacet(ITEMS, state, "categories");
    expect(categoryCounts.get("weight-loss")).toBe(1);
    expect(categoryCounts.get("growth-hormone-support")).toBe(1);
    expect(categoryCounts.get("sleep")).toBeUndefined();

    // The status facet ignores its own selection, so other statuses keep counts.
    const statusCounts = countFacet(ITEMS, state, "statuses");
    expect(statusCounts.get("approved")).toBe(1);
    expect(statusCounts.get("restricted")).toBe(2);
  });

  it("counts a peptide once per category it belongs to", () => {
    const counts = countFacet(ITEMS, createCatalogFilters(), "categories");
    expect(counts.get("gut-health")).toBe(1);
    expect(counts.get("growth-hormone-support")).toBe(2);
  });
});

describe("helpers", () => {
  it("applies filters then sort", () => {
    const state = { ...createCatalogFilters("name"), categories: ["weight-loss"] };
    expect(names(applyCatalogFilters(ITEMS, state))).toEqual(["AOD-9604", "Semaglutide"]);
  });

  it("reports active filters but ignores sort", () => {
    expect(hasActiveCatalogFilters(createCatalogFilters("name"))).toBe(false);
    expect(hasActiveCatalogFilters({ ...createCatalogFilters(), query: " x " })).toBe(true);
    expect(hasActiveCatalogFilters({ ...createCatalogFilters(), grades: ["B"] })).toBe(true);
  });

  it("lists unique classes alphabetically", () => {
    expect(listCatalogClasses(ITEMS)).toEqual([
      "GLP-1 & metabolic",
      "Growth hormone",
      "Healing & recovery",
    ]);
  });

  it("trims a route to its plain name", () => {
    expect(
      shortRouteLabel("Subcutaneous injection (unapproved; zero human trials); Oral capsule"),
    ).toBe("Subcutaneous injection");
    expect(shortRouteLabel("Oral tablet or capsule (investigational)")).toBe(
      "Oral tablet or capsule",
    );
    expect(shortRouteLabel(undefined)).toBe("");
  });

  it("detects oral first routes", () => {
    expect(isOralRoute("Oral capsule or tablet (human clinical trials)")).toBe(true);
    expect(isOralRoute("Subcutaneous injection; Oral tablet")).toBe(false);
  });

  it("toggles a value without mutating", () => {
    const list = ["a"];
    expect(toggleValue(list, "b")).toEqual(["a", "b"]);
    expect(toggleValue(list, "a")).toEqual([]);
    expect(list).toEqual(["a"]);
  });
});
