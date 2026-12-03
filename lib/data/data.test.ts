import mongoose from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockCacheTag,
  mockCacheLife,
  mockRevalidateTag,
  mockUpdateTag,
  mockRevalidatePath,
} = vi.hoisted(() => ({
  mockCacheTag: vi.fn(),
  mockCacheLife: vi.fn(),
  mockRevalidateTag: vi.fn(),
  mockUpdateTag: vi.fn(),
  mockRevalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({
  cacheTag: mockCacheTag,
  cacheLife: mockCacheLife,
  revalidateTag: mockRevalidateTag,
  updateTag: mockUpdateTag,
  revalidatePath: mockRevalidatePath,
}));

vi.mock("@/lib/db", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(mongoose),
  disconnectFromDatabase: vi.fn().mockResolvedValue(undefined),
}));

import {
  CACHE_TAGS,
  computeSiteStatsFromRecords,
  countWords,
  estimateReadingTimeMinutes,
  formatCheckedLabel,
  formatDisplayDate,
  formatUpdatedLabel,
  getPeptideBySlug,
  getPublishedPeptides,
  getPublishedRedirects,
  revalidatePeptide,
  revalidateRedirects,
  sortPeptidesApprovedFirst,
} from "@/lib/data/index";
import { serializeSitePage } from "@/lib/data/serializers";
import { PeptideModel, RedirectModel, type SitePageDocument } from "@/lib/models/index";
import {
  clearProxyRedirectCache,
  getCachedProxyRedirectMap,
  setProxyRedirectCache,
} from "@/lib/redirects/proxy-cache";

describe("Data formatters and computed stats", () => {
  it("formats deterministic UTC dates and labels", () => {
    expect(formatDisplayDate("2026-12-01T00:00:00.000Z")).toBe("1 Dec 2026");
    expect(formatUpdatedLabel("2026-12-01")).toBe("Updated 1 Dec 2026");
    expect(formatCheckedLabel("2026-12-01")).toBe("Checked 1 Dec 2026");
    expect(formatDisplayDate(null)).toBeNull();
  });

  it("sorts approved medicines before compoundable, research-only, and restricted compounds", () => {
    const items = [
      { name: "BPC-157", legalStatus: "research-only" as const },
      { name: "Melanotan II", legalStatus: "restricted" as const },
      { name: "Sermorelin", legalStatus: "compoundable" as const },
      { name: "Semaglutide", legalStatus: "approved" as const },
      { name: "Tirzepatide", legalStatus: "approved" as const },
    ];

    const sorted = sortPeptidesApprovedFirst(items);
    expect(sorted.map((item) => item.name)).toEqual([
      "Semaglutide",
      "Tirzepatide",
      "Sermorelin",
      "BPC-157",
      "Melanotan II",
    ]);
  });

  it("computes counts per goal, legal-status totals, evidence counts, and latest dates", () => {
    const stats = computeSiteStatsFromRecords({
      peptides: [
        {
          id: "p1",
          legalStatus: "approved",
          evidenceGrade: "A",
          updatedAt: "2026-12-01T10:00:00.000Z",
        },
        {
          id: "p2",
          legalStatus: "research-only",
          evidenceGrade: "D",
          updatedAt: "2026-12-02T12:00:00.000Z",
        },
      ],
      goals: [
        {
          slug: "weight-loss",
          // Includes a draft peptide ID ("draft-99") that must be excluded
          publishedPeptideIds: ["p1", "draft-99"],
          updatedAt: "2026-12-01T08:00:00.000Z",
        },
        {
          slug: "healing",
          publishedPeptideIds: ["p2", "p2"],
          updatedAt: "2026-12-01T08:00:00.000Z",
        },
      ],
      regulatoryEntries: [
        {
          legalStatus: "approved",
          checkedDate: "2026-11-30T00:00:00.000Z",
          updatedAt: "2026-12-01T09:00:00.000Z",
        },
        {
          legalStatus: "research-only",
          checkedDate: "2026-12-02T00:00:00.000Z",
          updatedAt: "2026-12-02T09:00:00.000Z",
        },
      ],
      glossaryCount: 40,
      guideCount: 15,
      newsCount: 2,
      comparisonCount: 15,
    });

    expect(stats.totalPeptides).toBe(2);
    expect(stats.totalGoals).toBe(2);
    expect(stats.peptideCountsByGoal).toEqual({
      "weight-loss": 1,
      healing: 1,
    });
    expect(stats.legalStatusCounts).toEqual({
      approved: 1,
      compoundable: 0,
      "research-only": 1,
      restricted: 0,
    });
    expect(stats.evidenceGradeCounts).toEqual({
      A: 1,
      B: 0,
      C: 0,
      D: 1,
    });
    expect(stats.latestRegulatoryCheckedDate).toBe("2026-12-02T00:00:00.000Z");
    expect(stats.latestUpdatedAt).toBe("2026-12-02T12:00:00.000Z");
  });

  it("counts real Markdown prose words and reading time", () => {
    const sample =
      ":::takeaways[Title]\n- One two three\n:::\n\n{{calculator peptide=\"semaglutide\"}}\n\nFour five six.";
    expect(countWords(sample)).toBe(6);
    expect(estimateReadingTimeMinutes(sample)).toBe(1);
  });

  it("omits internal legalReviewStatus from public SitePageDTO", () => {
    const fakeDoc: SitePageDocument = {
      _id: new mongoose.Types.ObjectId(),
      title: "Privacy policy",
      slug: "privacy",
      eyebrow: "Legal",
      subtitle: "Plain privacy policy.",
      metaDescription: "Privacy policy summary.",
      category: "legal",
      body: "## Overview\n\nMinimal data.",
      faqs: [],
      legalReviewStatus: "Draft pending legal review",
      status: "published",
      sample: false,
      createdAt: new Date("2026-12-03T00:00:00.000Z"),
      updatedAt: new Date("2026-12-03T00:00:00.000Z"),
    };

    const dto = serializeSitePage(fakeDoc);
    expect(dto.slug).toBe("privacy");
    expect("legalReviewStatus" in dto).toBe(false);
  });
});

describe("Cached data reads and revalidation helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearProxyRedirectCache();
  });

  it("queries only published peptides and tags cache entries", async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const leanMock = vi.fn().mockResolvedValue([
      {
        _id: fakeId,
        name: "Semaglutide",
        slug: "semaglutide",
        aliases: ["Ozempic"],
        category: "GLP-1 & metabolic",
        isPeptide: true,
        summary: "Approved GLP-1 agonist.",
        evidenceGrade: "A",
        legalStatus: "approved",
        routes: ["Subcutaneous injection"],
        halfLife: "~7 days",
        wadaStatus: "Not prohibited",
        rxRequired: true,
        popularRank: 1,
        sample: true,
        updatedAt: new Date("2026-12-01T00:00:00.000Z"),
      },
    ]);
    const sortMock = vi.fn().mockReturnValue({ lean: leanMock });
    const findSpy = vi
      .spyOn(PeptideModel, "find")
      .mockReturnValue({ sort: sortMock } as unknown as ReturnType<
        typeof PeptideModel.find
      >);

    const peptides = await getPublishedPeptides();

    expect(findSpy).toHaveBeenCalledWith({ status: "published" });
    expect(mockCacheLife).toHaveBeenCalledWith("hours");
    expect(mockCacheTag).toHaveBeenCalledWith(CACHE_TAGS.peptides);
    expect(peptides).toHaveLength(1);
    expect(peptides[0]?.id).toBe(fakeId.toHexString());
    expect(peptides[0]?.slug).toBe("semaglutide");

    findSpy.mockRestore();
  });

  it("returns null when a peptide slug is missing or unpublished", async () => {
    const chain = {
      populate: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(null),
    };
    const findOneSpy = vi
      .spyOn(PeptideModel, "findOne")
      .mockReturnValue(
        chain as unknown as ReturnType<typeof PeptideModel.findOne>,
      );

    const result = await getPeptideBySlug("draft-only-compound");
    expect(findOneSpy).toHaveBeenCalledWith({
      slug: "draft-only-compound",
      status: "published",
    });
    expect(mockCacheTag).toHaveBeenCalledWith(
      CACHE_TAGS.peptides,
      "peptide:draft-only-compound",
    );
    expect(result).toBeNull();

    findOneSpy.mockRestore();
  });

  it("caches redirects under the 'redirects' tag and invalidates both Next cache and proxy memory cache", async () => {
    const leanMock = vi
      .fn()
      .mockResolvedValue([
        { from: "/old-semaglutide", to: "/peptides/semaglutide", code: 301 },
      ]);
    const sortMock = vi.fn().mockReturnValue({ lean: leanMock });
    const selectMock = vi.fn().mockReturnValue({ sort: sortMock });
    const findSpy = vi
      .spyOn(RedirectModel, "find")
      .mockReturnValue({ select: selectMock } as unknown as ReturnType<
        typeof RedirectModel.find
      >);

    const rules = await getPublishedRedirects();
    expect(mockCacheLife).toHaveBeenCalledWith("max");
    expect(mockCacheTag).toHaveBeenCalledWith(CACHE_TAGS.redirects);
    expect(rules).toEqual([
      { from: "/old-semaglutide", to: "/peptides/semaglutide", code: 301 },
    ]);

    setProxyRedirectCache(rules);
    expect(getCachedProxyRedirectMap()?.get("/old-semaglutide")?.to).toBe(
      "/peptides/semaglutide",
    );

    revalidateRedirects();
    expect(mockRevalidateTag).toHaveBeenCalledWith("redirects", "max");
    expect(getCachedProxyRedirectMap()).toBeNull();

    revalidatePeptide("semaglutide", { immediate: true });
    expect(mockUpdateTag).toHaveBeenCalledWith("peptide:semaglutide");
    expect(mockUpdateTag).toHaveBeenCalledWith("peptides");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/peptides/semaglutide");

    findSpy.mockRestore();
  });
});
