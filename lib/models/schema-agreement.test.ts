import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import {
  GlossaryTermModel,
  PeptideModel,
  PostModel,
  RegulatoryEntryModel,
  SitePageModel,
} from "@/lib/models/index";
import {
  CONTENT_STATUSES,
  EVIDENCE_GRADES,
  LEGAL_STATUSES,
  PAGE_CATEGORIES,
  POST_TYPES,
  glossaryTermSchema,
  peptideSchema,
  postSchema,
  regulatoryEntrySchema,
  sitePageSchema,
} from "@/lib/schemas/index";

function getMongooseRequiredTopLevelFields(schema: mongoose.Schema): string[] {
  const required: string[] = [];
  for (const [pathName, schemaType] of Object.entries(schema.paths)) {
    if (pathName.startsWith("_") || pathName.includes(".")) continue;
    const options = (schemaType as { options?: { required?: unknown; default?: unknown } })
      .options;
    if (options?.required && options.default === undefined) {
      required.push(pathName);
    }
  }
  return required.sort();
}

function getMongooseTopLevelFields(schema: mongoose.Schema): Set<string> {
  const fields = new Set<string>();
  for (const pathName of Object.keys(schema.paths)) {
    if (pathName === "_id" || pathName === "__v" || pathName === "createdAt" || pathName === "updatedAt") {
      continue;
    }
    const root = pathName.split(".")[0];
    if (root) fields.add(root);
  }
  return fields;
}

describe("Zod and Mongoose schema agreement", () => {
  it("keeps Peptide Zod shape and Mongoose schema paths, enums, and validation aligned", async () => {
    const zodFields = new Set(Object.keys(peptideSchema.shape));
    const mongooseFields = getMongooseTopLevelFields(PeptideModel.schema);

    expect([...zodFields].sort()).toEqual([...mongooseFields].sort());

    const evidenceEnum = (
      PeptideModel.schema.path("evidenceGrade") as unknown as {
        enumValues: string[];
      }
    ).enumValues;
    const legalEnum = (
      PeptideModel.schema.path("legalStatus") as unknown as {
        enumValues: string[];
      }
    ).enumValues;
    const statusEnum = (
      PeptideModel.schema.path("status") as unknown as {
        enumValues: string[];
      }
    ).enumValues;

    expect(evidenceEnum).toEqual([...EVIDENCE_GRADES]);
    expect(legalEnum).toEqual([...LEGAL_STATUSES]);
    expect(statusEnum).toEqual([...CONTENT_STATUSES]);

    const validPeptide = {
      name: "Semaglutide",
      slug: "semaglutide",
      aliases: ["Ozempic"],
      category: "GLP-1 & metabolic",
      isPeptide: true,
      summary: "Approved GLP-1 receptor agonist.",
      mechanism: "Activates GLP-1 receptors.",
      body: "## Overview\n\nBody text.",
      evidenceGrade: "A" as const,
      routes: ["Subcutaneous injection"],
      halfLife: "~7 days",
      storageDry: "Refrigerate at 2-8 C.",
      storageMixed: "Follow label window.",
      wadaStatus: "Not prohibited (monitored)",
      rxRequired: true,
      legalStatus: "approved" as const,
      priceRanges: [
        { channel: "Brand list", lowUsd: 900, highUsd: 1400, unit: "per month" },
      ],
      priceCheckedDate: new Date("2026-12-01"),
      reviewer: null,
      lastReviewed: null,
      status: "published" as const,
    };

    const zodParsed = peptideSchema.safeParse(validPeptide);
    expect(zodParsed.success).toBe(true);

    const mongooseDoc = new PeptideModel(zodParsed.success ? zodParsed.data : validPeptide);
    await expect(mongooseDoc.validate()).resolves.toBeUndefined();

    // Both reject invalid evidenceGrade and invalid slug
    const invalidCandidate = {
      ...validPeptide,
      slug: "Bad Slug!",
      evidenceGrade: "Z",
    };
    expect(peptideSchema.safeParse(invalidCandidate).success).toBe(false);
    await expect(new PeptideModel(invalidCandidate).validate()).rejects.toThrow();
  });

  it("keeps RegulatoryEntry Zod shape and Mongoose schema aligned", async () => {
    const zodFields = new Set(Object.keys(regulatoryEntrySchema.shape));
    const mongooseFields = getMongooseTopLevelFields(RegulatoryEntryModel.schema);

    expect([...zodFields].sort()).toEqual([...mongooseFields].sort());

    const legalEnum = (
      RegulatoryEntryModel.schema.path("legalStatus") as unknown as {
        enumValues: string[];
      }
    ).enumValues;
    expect(legalEnum).toEqual([...LEGAL_STATUSES]);

    const validId = new mongoose.Types.ObjectId().toHexString();
    const validEntry = {
      peptide: validId,
      slug: "semaglutide",
      legalStatus: "approved" as const,
      fdaStatus: "Approved NDA 209637",
      approvedBrands: ["Ozempic"],
      compounding503A: "Limited exceptions",
      compounding503B: "Not permitted outside shortage",
      compoundingSummary: "Limited to statutory exceptions",
      rxRequired: true,
      wadaStatus: "Not prohibited",
      countryNotes: [],
      sourceUrl: "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=209637",
      checkedDate: new Date("2026-12-01"),
      changeLog: [
        {
          date: new Date("2026-12-01"),
          field: "legalStatus",
          from: "draft",
          to: "approved",
          sourceUrl: "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=209637",
        },
      ],
      status: "published" as const,
    };

    expect(regulatoryEntrySchema.safeParse(validEntry).success).toBe(true);
    await expect(new RegulatoryEntryModel(validEntry).validate()).resolves.toBeUndefined();

    // Both reject missing required fields and bad status
    const requiredByMongoose = getMongooseRequiredTopLevelFields(
      RegulatoryEntryModel.schema,
    );
    expect(requiredByMongoose).toContain("peptide");
    expect(requiredByMongoose).toContain("checkedDate");
    expect(requiredByMongoose).toContain("sourceUrl");

    const invalidEntry = { ...validEntry, legalStatus: "over-the-counter" };
    expect(regulatoryEntrySchema.safeParse(invalidEntry).success).toBe(false);
    await expect(new RegulatoryEntryModel(invalidEntry).validate()).rejects.toThrow();
  });

  it("keeps Post and GlossaryTerm schemas aligned with Mongoose", () => {
    expect(Object.keys(postSchema.shape).sort()).toEqual(
      [...getMongooseTopLevelFields(PostModel.schema)].sort(),
    );
    expect(Object.keys(glossaryTermSchema.shape).sort()).toEqual(
      [...getMongooseTopLevelFields(GlossaryTermModel.schema)].sort(),
    );

    const postTypeEnum = (
      PostModel.schema.path("type") as unknown as { enumValues: string[] }
    ).enumValues;
    expect(postTypeEnum).toEqual([...POST_TYPES]);
  });

  it("keeps SitePage schema aligned with Mongoose", () => {
    expect(Object.keys(sitePageSchema.shape).sort()).toEqual(
      [...getMongooseTopLevelFields(SitePageModel.schema)].sort(),
    );

    const categoryEnum = (
      SitePageModel.schema.path("category") as unknown as {
        enumValues: string[];
      }
    ).enumValues;
    expect(categoryEnum).toEqual([...PAGE_CATEGORIES]);
  });
});
