"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import type { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import {
  blendToChecklistInput,
  comparisonToChecklistInput,
  correctionToChecklistInput,
  glossaryToChecklistInput,
  goalToChecklistInput,
  pageToChecklistInput,
  personToChecklistInput,
  postToChecklistInput,
  regulatoryToChecklistInput,
} from "@/lib/admin/checklist-mappers";
import { runPeptidePublishChecklist } from "@/lib/admin/peptide-publish";
import {
  runPrePublishChecklist,
  type PrePublishCheckItem,
} from "@/lib/admin/pre-publish";
import { applySlugRedirects } from "@/lib/admin/redirects-db";
import { appendRegulatoryStatusChanges } from "@/lib/admin/regulatory-changelog";
import type { AdminSectionKey } from "@/lib/admin/sections";
import type { PlannedSlugRedirect } from "@/lib/admin/slug-redirects";
import { canonicalComparisonSlug } from "@/lib/compare/comparison-helpers";
import {
  revalidateBlend,
  revalidateComparison,
  revalidateCorrections,
  revalidateGlossaryTerm,
  revalidateGoal,
  revalidatePeptide,
  revalidatePerson,
  revalidatePost,
  revalidateRedirects,
  revalidateRegulatory,
  revalidateSitePage,
  revalidateStudy,
} from "@/lib/data/revalidate";
import {
  BlendModel,
  ComparisonModel,
  CorrectionModel,
  GlossaryTermModel,
  GoalModel,
  MessageModel,
  PeptideModel,
  PersonModel,
  PostModel,
  RedirectModel,
  RegulatoryEntryModel,
  SitePageModel,
  StudyModel,
  SubscriberModel,
} from "@/lib/models/index";
import {
  blendSchema,
  comparisonSchema,
  correctionSchema,
  glossaryTermSchema,
  goalSchema,
  messageSchema,
  peptideSchema,
  personSchema,
  postSchema,
  redirectSchema,
  regulatoryEntrySchema,
  sitePageSchema,
  studySchema,
  subscriberSchema,
  type ContentStatus,
} from "@/lib/schemas/index";

export type PublishableSectionKey =
  | "peptides"
  | "blends"
  | "goals"
  | "comparisons"
  | "glossary"
  | "posts"
  | "pages"
  | "regulatory"
  | "people"
  | "corrections";

export type ReviewableSectionKey =
  | "peptides"
  | "blends"
  | "goals"
  | "comparisons"
  | "glossary"
  | "posts";

export interface AdminMutationSuccess {
  ok: true;
  id: string;
  slug?: string;
  status?: string;
  lastReviewed?: string | null;
  createdRedirects?: PlannedSlugRedirect[];
  appendedChangeLogCount?: number;
  message: string;
}

export interface AdminMutationError {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string>;
  checklistErrors?: PrePublishCheckItem[];
}

export type AdminMutationResult = AdminMutationSuccess | AdminMutationError;

function formatZodErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

function handleMongoWriteError(err: unknown): AdminMutationError {
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  ) {
    const keyValue = (err as { keyValue?: Record<string, unknown> }).keyValue;
    const duplicateKey = keyValue ? Object.keys(keyValue)[0] : undefined;
    const duplicateValue = duplicateKey ? String(keyValue?.[duplicateKey]) : "";
    if (duplicateKey) {
      return {
        ok: false,
        error: `A record with ${duplicateKey} "${duplicateValue}" already exists.`,
        fieldErrors: {
          [duplicateKey]: `This ${duplicateKey} is already in use.`,
        },
      };
    }
    return {
      ok: false,
      error: "A record with this unique value already exists.",
    };
  }

  return {
    ok: false,
    error:
      err instanceof Error
        ? err.message
        : "Unable to save record. Check the fields and try again.",
  };
}

function revalidateAdminShell(section: AdminSectionKey, id?: string): void {
  revalidatePath("/admin");
  revalidatePath(`/admin/${section}`);
  if (id) {
    revalidatePath(`/admin/${section}/${id}`);
  }
}

/**
 * Cleans blank optional fields inside an array of plain objects. Empty strings
 * in `stringKeys` become `undefined`; blank or zero-or-less values in
 * `numberKeys` become `undefined` too, so a cleared number box doesn't fail
 * validation.
 */
function cleanNestedRecords(
  value: unknown,
  stringKeys: readonly string[],
  numberKeys: readonly string[] = [],
): unknown {
  if (!Array.isArray(value)) return value;
  return value.map((item) => {
    if (typeof item !== "object" || item === null) return item;
    const copy = stripEmptyOptionalStrings(
      item as Record<string, unknown>,
      stringKeys,
    );
    for (const key of numberKeys) {
      const raw = copy[key];
      if (raw === "" || raw === null || (typeof raw === "number" && !(raw > 0))) {
        copy[key] = undefined;
      }
    }
    return copy;
  });
}

async function resolvePeptideSlugsByIds(
  ids: readonly (Types.ObjectId | string)[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const validIds = ids
    .map((v) => (typeof v === "string" ? v : v.toHexString()))
    .filter((v) => Types.ObjectId.isValid(v));
  if (validIds.length === 0) return [];
  const docs = await PeptideModel.find({ _id: { $in: validIds } })
    .select({ slug: 1 })
    .lean();
  return docs.map((d) => d.slug);
}

/**
 * Strips empty strings from optional string fields before Zod validation so
 * blank HTML inputs cleanly validate as `undefined` (or `null` where nullable).
 */
function stripEmptyOptionalStrings(
  raw: Record<string, unknown>,
  optionalKeys: readonly string[],
  nullableKeys: readonly string[] = [],
): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...raw };
  for (const key of optionalKeys) {
    if (typeof copy[key] === "string" && copy[key].trim() === "") {
      copy[key] = undefined;
    }
  }
  for (const key of nullableKeys) {
    if (typeof copy[key] === "string" && copy[key].trim() === "") {
      copy[key] = null;
    }
  }
  return copy;
}

export async function saveAdminDocumentAction(input: {
  section: AdminSectionKey;
  id?: string | null;
  data: unknown;
}): Promise<AdminMutationResult> {
  await requireAdmin();
  await connectToDatabase();

  const isUpdate = Boolean(input.id);
  if (isUpdate && (!input.id || !Types.ObjectId.isValid(input.id))) {
    return { ok: false, error: "Invalid document ID." };
  }

  const rawData =
    typeof input.data === "object" && input.data !== null
      ? (input.data as Record<string, unknown>)
      : {};

  try {
    switch (input.section) {
      case "peptides": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          [
            "chemicalClass",
            "metaDescription",
            "evidenceSummary",
            "legalAccessSummary",
          ],
          ["regulatoryEntry", "author", "reviewer", "lastReviewed", "priceCheckedDate"],
        );
        // Clean optional sourceUrl on labelDoses
        if (Array.isArray(cleaned.labelDoses)) {
          cleaned.labelDoses = cleaned.labelDoses.map((item) =>
            typeof item === "object" && item !== null
              ? stripEmptyOptionalStrings(item as Record<string, unknown>, [
                  "sourceUrl",
                ])
              : item,
          );
        }
        // Blank optional fields on price ranges, cited tool data and per-vial entries
        cleaned.priceRanges = cleanNestedRecords(cleaned.priceRanges, [
          "notes",
          "sourceUrl",
          "sourceLabel",
        ]);
        cleaned.mixedShelfLife = cleanNestedRecords(cleaned.mixedShelfLife, [
          "sourceUrl",
          "pmid",
          "doi",
          "notes",
        ]);
        cleaned.perVialNotes = cleanNestedRecords(
          cleaned.perVialNotes,
          ["metaDescription", "syringeType"],
          ["waterMl", "targetDoseMcg"],
        );
        if (
          typeof cleaned.halfLifeData === "object" &&
          cleaned.halfLifeData !== null
        ) {
          cleaned.halfLifeData = stripEmptyOptionalStrings(
            cleaned.halfLifeData as Record<string, unknown>,
            ["sourceUrl", "pmid", "doi", "notes"],
          );
        }
        const parsed = peptideSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        if (value.status === "published") {
          const checklist = runPeptidePublishChecklist(value);
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let createdRedirects: PlannedSlugRedirect[] = [];
        let oldSlug: string | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await PeptideModel.findById(input.id).lean();
          if (!prev) return { ok: false, error: "Peptide not found." };
          oldSlug = prev.slug;

          await PeptideModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;

          if (oldSlug !== value.slug) {
            createdRedirects = await applySlugRedirects(
              { section: "peptides", slug: oldSlug },
              { section: "peptides", slug: value.slug },
            );
          }
        } else {
          const created = await PeptideModel.create(value);
          docId = created._id.toHexString();
        }

        revalidatePeptide(value.slug, { immediate: true });
        if (oldSlug && oldSlug !== value.slug) {
          revalidatePeptide(oldSlug, { immediate: true });
        }
        revalidateAdminShell("peptides", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          createdRedirects,
          message:
            createdRedirects.length > 0
              ? `Saved peptide and created 301 redirect from /peptides/${oldSlug}.`
              : value.status === "published"
                ? "Peptide saved and published."
                : "Peptide draft saved.",
        };
      }

      case "blends": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          ["metaDescription"],
          ["author", "reviewer", "lastReviewed"],
        );
        const parsed = blendSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        if (value.status === "published") {
          const checklist = runPrePublishChecklist(blendToChecklistInput(value));
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let createdRedirects: PlannedSlugRedirect[] = [];
        let oldSlug: string | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await BlendModel.findById(input.id).lean();
          if (!prev) return { ok: false, error: "Blend not found." };
          oldSlug = prev.slug;

          await BlendModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;

          if (oldSlug !== value.slug) {
            createdRedirects = await applySlugRedirects(
              { section: "blends", slug: oldSlug },
              { section: "blends", slug: value.slug },
            );
          }
        } else {
          const created = await BlendModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateBlend(value.slug, { immediate: true });
        if (oldSlug && oldSlug !== value.slug) {
          revalidateBlend(oldSlug, { immediate: true });
        }
        revalidateAdminShell("blends", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          createdRedirects,
          message:
            createdRedirects.length > 0
              ? `Saved blend and created 301 redirect from /peptides/blends/${oldSlug}.`
              : value.status === "published"
                ? "Blend saved and published."
                : "Blend draft saved.",
        };
      }

      case "goals": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          ["metaDescription"],
          ["author", "reviewer", "lastReviewed"],
        );
        const parsed = goalSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        if (value.status === "published") {
          const checklist = runPrePublishChecklist(goalToChecklistInput(value));
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let createdRedirects: PlannedSlugRedirect[] = [];
        let oldSlug: string | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await GoalModel.findById(input.id).lean();
          if (!prev) return { ok: false, error: "Goal not found." };
          oldSlug = prev.slug;

          await GoalModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;

          if (oldSlug !== value.slug) {
            createdRedirects = await applySlugRedirects(
              { section: "goals", slug: oldSlug },
              { section: "goals", slug: value.slug },
            );
          }
        } else {
          const created = await GoalModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateGoal(value.slug, { immediate: true });
        if (oldSlug && oldSlug !== value.slug) {
          revalidateGoal(oldSlug, { immediate: true });
        }
        revalidateAdminShell("goals", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          createdRedirects,
          message:
            createdRedirects.length > 0
              ? `Saved goal and created 301 redirect from /categories/${oldSlug}.`
              : value.status === "published"
                ? "Goal saved and published."
                : "Goal draft saved.",
        };
      }

      case "comparisons": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          ["metaDescription"],
          ["author", "reviewer", "lastReviewed"],
        );
        const parsed = comparisonSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        const pairDocs = await PeptideModel.find({
          _id: { $in: [value.peptideA, value.peptideB] },
        })
          .select({ _id: 1, slug: 1 })
          .lean();
        const slugById = new Map(
          pairDocs.map((p) => [p._id.toHexString(), p.slug]),
        );
        const slugA = slugById.get(value.peptideA);
        const slugB = slugById.get(value.peptideB);
        if (slugA && slugB) {
          const expectedSlug = canonicalComparisonSlug(slugA, slugB);
          if (value.slug !== expectedSlug) {
            return {
              ok: false,
              error: "Comparison slug must follow canonical alphabetical order.",
              fieldErrors: {
                slug: `Use canonical alphabetical slug "${expectedSlug}" (reversed URLs redirect automatically).`,
              },
            };
          }
        }

        if (value.status === "published") {
          const checklist = runPrePublishChecklist(
            comparisonToChecklistInput(value),
          );
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let createdRedirects: PlannedSlugRedirect[] = [];
        let oldSlug: string | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await ComparisonModel.findById(input.id).lean();
          if (!prev) return { ok: false, error: "Comparison not found." };
          oldSlug = prev.slug;

          await ComparisonModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;

          if (oldSlug !== value.slug) {
            createdRedirects = await applySlugRedirects(
              { section: "comparisons", slug: oldSlug },
              { section: "comparisons", slug: value.slug },
            );
          }
        } else {
          const created = await ComparisonModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateComparison(value.slug, { immediate: true });
        if (oldSlug && oldSlug !== value.slug) {
          revalidateComparison(oldSlug, { immediate: true });
        }
        revalidateAdminShell("comparisons", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          createdRedirects,
          message:
            createdRedirects.length > 0
              ? `Saved comparison and created 301 redirect from /compare/${oldSlug}.`
              : value.status === "published"
                ? "Comparison saved and published."
                : "Comparison draft saved.",
        };
      }

      case "glossary": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          ["metaDescription", "workedExample"],
          ["author", "reviewer", "lastReviewed"],
        );
        const parsed = glossaryTermSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        if (value.status === "published") {
          const checklist = runPrePublishChecklist(
            glossaryToChecklistInput(value),
          );
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let createdRedirects: PlannedSlugRedirect[] = [];
        let oldSlug: string | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await GlossaryTermModel.findById(input.id).lean();
          if (!prev) return { ok: false, error: "Glossary term not found." };
          oldSlug = prev.slug;

          await GlossaryTermModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;

          if (oldSlug !== value.slug) {
            createdRedirects = await applySlugRedirects(
              { section: "glossary", slug: oldSlug },
              { section: "glossary", slug: value.slug },
            );
          }
        } else {
          const created = await GlossaryTermModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateGlossaryTerm(value.slug, { immediate: true });
        if (oldSlug && oldSlug !== value.slug) {
          revalidateGlossaryTerm(oldSlug, { immediate: true });
        }
        revalidateAdminShell("glossary", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          createdRedirects,
          message:
            createdRedirects.length > 0
              ? `Saved glossary term and created 301 redirect from /glossary/${oldSlug}.`
              : value.status === "published"
                ? "Glossary term saved and published."
                : "Glossary term draft saved.",
        };
      }

      case "posts": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          ["metaDescription"],
          ["author", "reviewer", "lastReviewed", "publishedAt"],
        );
        const parsed = postSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = {
          ...parsed.data,
          publishedAt:
            parsed.data.status === "published" && !parsed.data.publishedAt
              ? new Date()
              : parsed.data.publishedAt,
        };

        if (value.status === "published") {
          const checklist = runPrePublishChecklist(postToChecklistInput(value));
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let createdRedirects: PlannedSlugRedirect[] = [];
        let oldSlug: string | null = null;
        let oldType: "guide" | "news" | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await PostModel.findById(input.id).lean();
          if (!prev) return { ok: false, error: "Post not found." };
          oldSlug = prev.slug;
          oldType = prev.type;

          await PostModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;

          if (oldSlug !== value.slug || oldType !== value.type) {
            createdRedirects = await applySlugRedirects(
              { section: "posts", slug: oldSlug, postType: oldType },
              { section: "posts", slug: value.slug, postType: value.type },
            );
          }
        } else {
          const created = await PostModel.create(value);
          docId = created._id.toHexString();
        }

        revalidatePost(value.type, value.slug, { immediate: true });
        if (oldSlug && oldType && (oldSlug !== value.slug || oldType !== value.type)) {
          revalidatePost(oldType, oldSlug, { immediate: true });
        }
        revalidateAdminShell("posts", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          createdRedirects,
          message:
            createdRedirects.length > 0
              ? `Saved post and created 301 redirect from /${oldType === "news" ? "news" : "guides"}/${oldSlug}.`
              : value.status === "published"
                ? "Post saved and published."
                : "Post draft saved.",
        };
      }

      case "pages": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          ["eyebrow", "metaDescription"],
          ["legalReviewStatus"],
        );
        const parsed = sitePageSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        if (value.status === "published") {
          const checklist = runPrePublishChecklist(pageToChecklistInput(value));
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let createdRedirects: PlannedSlugRedirect[] = [];
        let oldSlug: string | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await SitePageModel.findById(input.id).lean();
          if (!prev) return { ok: false, error: "Page not found." };
          oldSlug = prev.slug;

          await SitePageModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;

          if (oldSlug !== value.slug) {
            createdRedirects = await applySlugRedirects(
              { section: "pages", slug: oldSlug },
              { section: "pages", slug: value.slug },
            );
          }
        } else {
          const created = await SitePageModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateSitePage(value.slug, { immediate: true });
        if (oldSlug && oldSlug !== value.slug) {
          revalidateSitePage(oldSlug, { immediate: true });
        }
        revalidateAdminShell("pages", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          createdRedirects,
          message:
            createdRedirects.length > 0
              ? `Saved page and created 301 redirect from /${oldSlug}.`
              : value.status === "published"
                ? "Page saved and published."
                : "Page draft saved.",
        };
      }

      case "studies": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          ["shortName", "authors", "journal", "url"],
          ["pmid", "doi"],
        );
        const parsed = studySchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        let oldPeptideIds: Types.ObjectId[] = [];
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await StudyModel.findById(input.id)
            .select({ peptides: 1 })
            .lean();
          if (!prev) return { ok: false, error: "Study not found." };
          oldPeptideIds = prev.peptides ?? [];

          await StudyModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;
        } else {
          const created = await StudyModel.create(value);
          docId = created._id.toHexString();
        }

        const affectedPeptideSlugs = await resolvePeptideSlugsByIds([
          ...oldPeptideIds,
          ...value.peptides,
        ]);
        revalidateStudy(affectedPeptideSlugs, { immediate: true });
        revalidateAdminShell("studies", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          message: "Study record saved.",
        };
      }

      case "regulatory": {
        const cleaned = stripEmptyOptionalStrings(rawData, ["sourceTitle"]);
        if (Array.isArray(cleaned.countryNotes)) {
          cleaned.countryNotes = cleaned.countryNotes.map((item) =>
            typeof item === "object" && item !== null
              ? stripEmptyOptionalStrings(item as Record<string, unknown>, [
                  "sourceUrl",
                ])
              : item,
          );
        }
        if (Array.isArray(cleaned.changeLog)) {
          cleaned.changeLog = cleaned.changeLog.map((item) =>
            typeof item === "object" && item !== null
              ? stripEmptyOptionalStrings(item as Record<string, unknown>, [
                  "summary",
                ])
              : item,
          );
        }

        const parsed = regulatoryEntrySchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        let value = parsed.data;
        let appendedChangeLogCount = 0;
        let oldPeptideId: Types.ObjectId | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await RegulatoryEntryModel.findById(input.id).lean();
          if (!prev) {
            return { ok: false, error: "Regulatory entry not found." };
          }
          oldPeptideId = prev.peptide;

          // Automatically append changeLog entries on any tracked status change.
          const diff = appendRegulatoryStatusChanges(
            {
              legalStatus: prev.legalStatus,
              fdaStatus: prev.fdaStatus,
              compounding503A: prev.compounding503A,
              compounding503B: prev.compounding503B,
              rxRequired: prev.rxRequired,
              wadaStatus: prev.wadaStatus,
              sourceUrl: prev.sourceUrl,
            },
            {
              legalStatus: value.legalStatus,
              fdaStatus: value.fdaStatus,
              compounding503A: value.compounding503A,
              compounding503B: value.compounding503B,
              rxRequired: value.rxRequired,
              wadaStatus: value.wadaStatus,
              sourceUrl: value.sourceUrl,
            },
            value.changeLog,
          );

          value = {
            ...value,
            changeLog: diff.changeLog,
          };
          appendedChangeLogCount = diff.appended.length;
        }

        if (value.status === "published") {
          const checklist = runPrePublishChecklist(
            regulatoryToChecklistInput(value),
          );
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        if (isUpdate && input.id) {
          await RegulatoryEntryModel.updateOne(
            { _id: input.id },
            { $set: value },
          );
          docId = input.id;
        } else {
          const created = await RegulatoryEntryModel.create(value);
          docId = created._id.toHexString();
        }

        // Keep peptide -> regulatoryEntry back-reference linked.
        await PeptideModel.updateOne(
          { _id: value.peptide },
          { $set: { regulatoryEntry: new Types.ObjectId(docId) } },
        );

        const peptideSlugs = await resolvePeptideSlugsByIds([
          value.peptide,
          ...(oldPeptideId ? [oldPeptideId] : []),
        ]);
        if (peptideSlugs.length === 0) {
          revalidateRegulatory(value.slug, { immediate: true });
        } else {
          for (const slug of peptideSlugs) {
            revalidateRegulatory(slug, { immediate: true });
          }
        }
        revalidateAdminShell("regulatory", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          appendedChangeLogCount,
          message:
            appendedChangeLogCount > 0
              ? `Saved regulatory entry and appended ${appendedChangeLogCount} change-log ${appendedChangeLogCount === 1 ? "entry" : "entries"}.`
              : "Regulatory entry saved.",
        };
      }

      case "people": {
        const cleaned = stripEmptyOptionalStrings(rawData, [
          "jobTitle",
          "licenceNumber",
          "licenceLookupUrl",
        ]);
        const parsed = personSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        if (value.status === "published") {
          const checklist = runPrePublishChecklist(personToChecklistInput(value));
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let createdRedirects: PlannedSlugRedirect[] = [];
        let oldSlug: string | null = null;
        let docId: string;

        if (isUpdate && input.id) {
          const prev = await PersonModel.findById(input.id).lean();
          if (!prev) return { ok: false, error: "Person not found." };
          oldSlug = prev.slug;

          await PersonModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;

          if (oldSlug !== value.slug || prev.role !== value.role) {
            createdRedirects = await applySlugRedirects(
              { section: "people", slug: oldSlug, personRole: prev.role },
              { section: "people", slug: value.slug, personRole: value.role },
            );
          }
        } else {
          const created = await PersonModel.create(value);
          docId = created._id.toHexString();
        }

        revalidatePerson(value.slug, { immediate: true });
        if (oldSlug && oldSlug !== value.slug) {
          revalidatePerson(oldSlug, { immediate: true });
        }
        revalidateAdminShell("people", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          createdRedirects,
          message:
            createdRedirects.length > 0
              ? "Saved person and created 301 profile redirect."
              : "Person record saved.",
        };
      }

      case "corrections": {
        const cleaned = stripEmptyOptionalStrings(rawData, ["pageTitle"]);
        const parsed = correctionSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        if (value.status === "published") {
          const checklist = runPrePublishChecklist(
            correctionToChecklistInput(value),
          );
          if (!checklist.canPublish) {
            return {
              ok: false,
              error: "Cannot publish until all pre-publish blockers pass.",
              checklistErrors: checklist.blockers,
            };
          }
        }

        let docId: string;
        if (isUpdate && input.id) {
          const existing = await CorrectionModel.findById(input.id)
            .select({ _id: 1 })
            .lean();
          if (!existing) return { ok: false, error: "Correction not found." };
          await CorrectionModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;
        } else {
          const created = await CorrectionModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateCorrections({ immediate: true });
        revalidateAdminShell("corrections", docId);

        return {
          ok: true,
          id: docId,
          slug: value.slug,
          status: value.status,
          message: "Correction log entry saved.",
        };
      }

      case "redirects": {
        const cleaned = stripEmptyOptionalStrings(rawData, ["note"]);
        const parsed = redirectSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        let docId: string;
        if (isUpdate && input.id) {
          const existing = await RedirectModel.findById(input.id)
            .select({ _id: 1 })
            .lean();
          if (!existing) return { ok: false, error: "Redirect not found." };
          await RedirectModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;
        } else {
          const created = await RedirectModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateRedirects({ immediate: true });
        revalidateAdminShell("redirects", docId);

        return {
          ok: true,
          id: docId,
          message: "Redirect saved and proxy cache revalidated.",
        };
      }

      case "messages": {
        const cleaned = stripEmptyOptionalStrings(rawData, [
          "name",
          "pageUrl",
          "subject",
          "ipHash",
        ]);
        const parsed = messageSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = parsed.data;
        let docId: string;
        if (isUpdate && input.id) {
          const existing = await MessageModel.findById(input.id)
            .select({ _id: 1 })
            .lean();
          if (!existing) return { ok: false, error: "Message not found." };
          await MessageModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;
        } else {
          const created = await MessageModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateAdminShell("messages", docId);
        return {
          ok: true,
          id: docId,
          status: value.status,
          message: "Message updated.",
        };
      }

      case "subscribers": {
        const cleaned = stripEmptyOptionalStrings(
          rawData,
          ["sourcePage"],
          [
            "confirmToken",
            "confirmTokenExpiresAt",
            "confirmedAt",
            "unsubscribedAt",
          ],
        );
        if (!cleaned.unsubscribeToken) {
          cleaned.unsubscribeToken = randomBytes(24).toString("hex");
        }
        const parsed = subscriberSchema.safeParse(cleaned);
        if (!parsed.success) {
          return {
            ok: false,
            error: "Fix the highlighted validation errors.",
            fieldErrors: formatZodErrors(parsed.error),
          };
        }

        const value = {
          ...parsed.data,
          confirmedAt:
            parsed.data.status === "confirmed" && !parsed.data.confirmedAt
              ? new Date()
              : parsed.data.confirmedAt,
          unsubscribedAt:
            parsed.data.status === "unsubscribed" && !parsed.data.unsubscribedAt
              ? new Date()
              : parsed.data.unsubscribedAt,
        };

        let docId: string;
        if (isUpdate && input.id) {
          const existing = await SubscriberModel.findById(input.id)
            .select({ _id: 1 })
            .lean();
          if (!existing) return { ok: false, error: "Subscriber not found." };
          await SubscriberModel.updateOne({ _id: input.id }, { $set: value });
          docId = input.id;
        } else {
          const created = await SubscriberModel.create(value);
          docId = created._id.toHexString();
        }

        revalidateAdminShell("subscribers", docId);
        return {
          ok: true,
          id: docId,
          status: value.status,
          message: "Subscriber saved.",
        };
      }
    }
  } catch (err) {
    return handleMongoWriteError(err);
  }
}

export async function setPublishStatusAction(input: {
  section: PublishableSectionKey;
  id: string;
  nextStatus: ContentStatus;
}): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!Types.ObjectId.isValid(input.id)) {
    return { ok: false, error: "Invalid document ID." };
  }

  await connectToDatabase();

  switch (input.section) {
    case "peptides": {
      const doc = await PeptideModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Peptide not found." };
      if (input.nextStatus === "published") {
        const checklist = runPeptidePublishChecklist({
          ...doc,
          regulatoryEntry: doc.regulatoryEntry?.toHexString() ?? null,
          goals: doc.goals.map((g) => g.toHexString()),
          relatedPeptides: doc.relatedPeptides.map((r) => r.toHexString()),
          studies: doc.studies.map((s) => s.toHexString()),
          author: doc.author?.toHexString() ?? null,
          reviewer: doc.reviewer?.toHexString() ?? null,
        });
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await PeptideModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      revalidatePeptide(doc.slug, { immediate: true });
      revalidateAdminShell("peptides", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Peptide published."
            : "Peptide unpublished (returned to draft).",
      };
    }

    case "blends": {
      const doc = await BlendModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Blend not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(
          blendToChecklistInput({
            ...doc,
            components: doc.components.map((c) => ({
              peptide: c.peptide.toHexString(),
              mg: c.mg,
            })),
            studies: (doc.studies ?? []).map((s) => s.toHexString()),
            author: doc.author?.toHexString() ?? null,
            reviewer: doc.reviewer?.toHexString() ?? null,
          }),
        );
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await BlendModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      revalidateBlend(doc.slug, { immediate: true });
      revalidateAdminShell("blends", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Blend published."
            : "Blend unpublished.",
      };
    }

    case "goals": {
      const doc = await GoalModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Goal not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(
          goalToChecklistInput({
            ...doc,
            peptides: doc.peptides.map((p) => p.toHexString()),
            relatedGoals: doc.relatedGoals.map((g) => g.toHexString()),
            author: doc.author?.toHexString() ?? null,
            reviewer: doc.reviewer?.toHexString() ?? null,
          }),
        );
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await GoalModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      revalidateGoal(doc.slug, { immediate: true });
      revalidateAdminShell("goals", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Goal published."
            : "Goal unpublished.",
      };
    }

    case "comparisons": {
      const doc = await ComparisonModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Comparison not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(
          comparisonToChecklistInput({
            ...doc,
            peptideA: doc.peptideA.toHexString(),
            peptideB: doc.peptideB.toHexString(),
            relatedComparisons: doc.relatedComparisons.map((c) =>
              c.toHexString(),
            ),
            author: doc.author?.toHexString() ?? null,
            reviewer: doc.reviewer?.toHexString() ?? null,
          }),
        );
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await ComparisonModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      revalidateComparison(doc.slug, { immediate: true });
      revalidateAdminShell("comparisons", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Comparison published."
            : "Comparison unpublished.",
      };
    }

    case "glossary": {
      const doc = await GlossaryTermModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Glossary term not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(
          glossaryToChecklistInput({
            ...doc,
            related: doc.related.map((r) => r.toHexString()),
            author: doc.author?.toHexString() ?? null,
            reviewer: doc.reviewer?.toHexString() ?? null,
          }),
        );
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await GlossaryTermModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      revalidateGlossaryTerm(doc.slug, { immediate: true });
      revalidateAdminShell("glossary", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Glossary term published."
            : "Glossary term unpublished.",
      };
    }

    case "posts": {
      const doc = await PostModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Post not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(
          postToChecklistInput({
            ...doc,
            author: doc.author?.toHexString() ?? null,
            reviewer: doc.reviewer?.toHexString() ?? null,
            relatedPeptides: doc.relatedPeptides.map((p) => p.toHexString()),
            relatedPosts: doc.relatedPosts.map((p) => p.toHexString()),
            studies: doc.studies.map((s) => s.toHexString()),
          }),
        );
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await PostModel.updateOne(
        { _id: input.id },
        {
          $set: {
            status: input.nextStatus,
            ...(input.nextStatus === "published" && !doc.publishedAt
              ? { publishedAt: new Date() }
              : {}),
          },
        },
      );
      revalidatePost(doc.type, doc.slug, { immediate: true });
      revalidateAdminShell("posts", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Post published."
            : "Post unpublished.",
      };
    }

    case "pages": {
      const doc = await SitePageModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Page not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(pageToChecklistInput(doc));
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await SitePageModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      revalidateSitePage(doc.slug, { immediate: true });
      revalidateAdminShell("pages", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Page published."
            : "Page unpublished.",
      };
    }

    case "regulatory": {
      const doc = await RegulatoryEntryModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Regulatory entry not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(
          regulatoryToChecklistInput({
            ...doc,
            peptide: doc.peptide.toHexString(),
          }),
        );
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await RegulatoryEntryModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      const slugs = await resolvePeptideSlugsByIds([doc.peptide]);
      revalidateRegulatory(slugs[0] ?? doc.slug, { immediate: true });
      revalidateAdminShell("regulatory", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Regulatory entry published."
            : "Regulatory entry unpublished.",
      };
    }

    case "people": {
      const doc = await PersonModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Person not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(personToChecklistInput(doc));
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await PersonModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      revalidatePerson(doc.slug, { immediate: true });
      revalidateAdminShell("people", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Person published."
            : "Person unpublished.",
      };
    }

    case "corrections": {
      const doc = await CorrectionModel.findById(input.id).lean();
      if (!doc) return { ok: false, error: "Correction not found." };
      if (input.nextStatus === "published") {
        const checklist = runPrePublishChecklist(
          correctionToChecklistInput(doc),
        );
        if (!checklist.canPublish) {
          return {
            ok: false,
            error: "Cannot publish until all pre-publish blockers pass.",
            checklistErrors: checklist.blockers,
          };
        }
      }
      await CorrectionModel.updateOne(
        { _id: input.id },
        { $set: { status: input.nextStatus } },
      );
      revalidateCorrections({ immediate: true });
      revalidateAdminShell("corrections", input.id);
      return {
        ok: true,
        id: input.id,
        slug: doc.slug,
        status: input.nextStatus,
        message:
          input.nextStatus === "published"
            ? "Correction published."
            : "Correction unpublished.",
      };
    }
  }
}

/**
 * Sets `lastReviewed = new Date()` on a health page. Enforces Decision D2 on
 * the server: refuses unless a real medical reviewer from `people` is linked.
 */
export async function markReviewedTodayAction(input: {
  section: ReviewableSectionKey;
  id: string;
  reviewerId?: string | null;
}): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!Types.ObjectId.isValid(input.id)) {
    return { ok: false, error: "Invalid document ID." };
  }

  await connectToDatabase();

  const resolveAndValidateReviewer = async (
    existingReviewer: Types.ObjectId | null | undefined,
  ): Promise<Types.ObjectId | null> => {
    const candidate = input.reviewerId?.trim() || existingReviewer?.toHexString();
    if (!candidate || !Types.ObjectId.isValid(candidate)) {
      return null;
    }
    const reviewerDoc = await PersonModel.findById(candidate)
      .select({ _id: 1, role: 1 })
      .lean();
    if (
      !reviewerDoc ||
      (reviewerDoc.role !== "reviewer" && reviewerDoc.role !== "both")
    ) {
      return null;
    }
    return reviewerDoc._id;
  };

  const now = new Date();

  switch (input.section) {
    case "peptides": {
      const doc = await PeptideModel.findById(input.id)
        .select({ slug: 1, reviewer: 1 })
        .lean();
      if (!doc) return { ok: false, error: "Peptide not found." };
      const reviewerOid = await resolveAndValidateReviewer(doc.reviewer);
      if (!reviewerOid) {
        return {
          ok: false,
          error:
            "Link a medical reviewer before marking this page reviewed (Decision D2).",
        };
      }
      await PeptideModel.updateOne(
        { _id: input.id },
        { $set: { reviewer: reviewerOid, lastReviewed: now } },
      );
      revalidatePeptide(doc.slug, { immediate: true });
      revalidateAdminShell("peptides", input.id);
      return {
        ok: true,
        id: input.id,
        lastReviewed: now.toISOString().slice(0, 10),
        message: "Marked reviewed today.",
      };
    }

    case "blends": {
      const doc = await BlendModel.findById(input.id)
        .select({ slug: 1, reviewer: 1 })
        .lean();
      if (!doc) return { ok: false, error: "Blend not found." };
      const reviewerOid = await resolveAndValidateReviewer(doc.reviewer);
      if (!reviewerOid) {
        return {
          ok: false,
          error:
            "Link a medical reviewer before marking this page reviewed (Decision D2).",
        };
      }
      await BlendModel.updateOne(
        { _id: input.id },
        { $set: { reviewer: reviewerOid, lastReviewed: now } },
      );
      revalidateBlend(doc.slug, { immediate: true });
      revalidateAdminShell("blends", input.id);
      return {
        ok: true,
        id: input.id,
        lastReviewed: now.toISOString().slice(0, 10),
        message: "Marked reviewed today.",
      };
    }

    case "goals": {
      const doc = await GoalModel.findById(input.id)
        .select({ slug: 1, reviewer: 1 })
        .lean();
      if (!doc) return { ok: false, error: "Goal not found." };
      const reviewerOid = await resolveAndValidateReviewer(doc.reviewer);
      if (!reviewerOid) {
        return {
          ok: false,
          error:
            "Link a medical reviewer before marking this page reviewed (Decision D2).",
        };
      }
      await GoalModel.updateOne(
        { _id: input.id },
        { $set: { reviewer: reviewerOid, lastReviewed: now } },
      );
      revalidateGoal(doc.slug, { immediate: true });
      revalidateAdminShell("goals", input.id);
      return {
        ok: true,
        id: input.id,
        lastReviewed: now.toISOString().slice(0, 10),
        message: "Marked reviewed today.",
      };
    }

    case "comparisons": {
      const doc = await ComparisonModel.findById(input.id)
        .select({ slug: 1, reviewer: 1 })
        .lean();
      if (!doc) return { ok: false, error: "Comparison not found." };
      const reviewerOid = await resolveAndValidateReviewer(doc.reviewer);
      if (!reviewerOid) {
        return {
          ok: false,
          error:
            "Link a medical reviewer before marking this page reviewed (Decision D2).",
        };
      }
      await ComparisonModel.updateOne(
        { _id: input.id },
        { $set: { reviewer: reviewerOid, lastReviewed: now } },
      );
      revalidateComparison(doc.slug, { immediate: true });
      revalidateAdminShell("comparisons", input.id);
      return {
        ok: true,
        id: input.id,
        lastReviewed: now.toISOString().slice(0, 10),
        message: "Marked reviewed today.",
      };
    }

    case "glossary": {
      const doc = await GlossaryTermModel.findById(input.id)
        .select({ slug: 1, reviewer: 1 })
        .lean();
      if (!doc) return { ok: false, error: "Glossary term not found." };
      const reviewerOid = await resolveAndValidateReviewer(doc.reviewer);
      if (!reviewerOid) {
        return {
          ok: false,
          error:
            "Link a medical reviewer before marking this page reviewed (Decision D2).",
        };
      }
      await GlossaryTermModel.updateOne(
        { _id: input.id },
        { $set: { reviewer: reviewerOid, lastReviewed: now } },
      );
      revalidateGlossaryTerm(doc.slug, { immediate: true });
      revalidateAdminShell("glossary", input.id);
      return {
        ok: true,
        id: input.id,
        lastReviewed: now.toISOString().slice(0, 10),
        message: "Marked reviewed today.",
      };
    }

    case "posts": {
      const doc = await PostModel.findById(input.id)
        .select({ slug: 1, type: 1, reviewer: 1 })
        .lean();
      if (!doc) return { ok: false, error: "Post not found." };
      const reviewerOid = await resolveAndValidateReviewer(doc.reviewer);
      if (!reviewerOid) {
        return {
          ok: false,
          error:
            "Link a medical reviewer before marking this page reviewed (Decision D2).",
        };
      }
      await PostModel.updateOne(
        { _id: input.id },
        { $set: { reviewer: reviewerOid, lastReviewed: now } },
      );
      revalidatePost(doc.type, doc.slug, { immediate: true });
      revalidateAdminShell("posts", input.id);
      return {
        ok: true,
        id: input.id,
        lastReviewed: now.toISOString().slice(0, 10),
        message: "Marked reviewed today.",
      };
    }
  }
}

export async function deleteAdminDocumentAction(input: {
  section: AdminSectionKey;
  id: string;
  redirectToList?: boolean;
}): Promise<AdminMutationResult> {
  await requireAdmin();
  if (!Types.ObjectId.isValid(input.id)) {
    return { ok: false, error: "Invalid document ID." };
  }

  await connectToDatabase();

  switch (input.section) {
    case "peptides": {
      const doc = await PeptideModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Peptide not found." };
      revalidatePeptide(doc.slug, { immediate: true });
      break;
    }
    case "blends": {
      const doc = await BlendModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Blend not found." };
      revalidateBlend(doc.slug, { immediate: true });
      break;
    }
    case "goals": {
      const doc = await GoalModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Goal not found." };
      revalidateGoal(doc.slug, { immediate: true });
      break;
    }
    case "comparisons": {
      const doc = await ComparisonModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Comparison not found." };
      revalidateComparison(doc.slug, { immediate: true });
      break;
    }
    case "glossary": {
      const doc = await GlossaryTermModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Glossary term not found." };
      revalidateGlossaryTerm(doc.slug, { immediate: true });
      break;
    }
    case "posts": {
      const doc = await PostModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Post not found." };
      revalidatePost(doc.type, doc.slug, { immediate: true });
      break;
    }
    case "pages": {
      const doc = await SitePageModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Page not found." };
      revalidateSitePage(doc.slug, { immediate: true });
      break;
    }
    case "studies": {
      const doc = await StudyModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Study not found." };
      const slugs = await resolvePeptideSlugsByIds(doc.peptides ?? []);
      revalidateStudy(slugs, { immediate: true });
      break;
    }
    case "regulatory": {
      const doc = await RegulatoryEntryModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Regulatory entry not found." };
      const slugs = await resolvePeptideSlugsByIds([doc.peptide]);
      revalidateRegulatory(slugs[0] ?? doc.slug, { immediate: true });
      break;
    }
    case "people": {
      const doc = await PersonModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Person not found." };
      revalidatePerson(doc.slug, { immediate: true });
      break;
    }
    case "corrections": {
      const doc = await CorrectionModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Correction not found." };
      revalidateCorrections({ immediate: true });
      break;
    }
    case "redirects": {
      const doc = await RedirectModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Redirect not found." };
      revalidateRedirects({ immediate: true });
      break;
    }
    case "messages": {
      const doc = await MessageModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Message not found." };
      break;
    }
    case "subscribers": {
      const doc = await SubscriberModel.findByIdAndDelete(input.id).lean();
      if (!doc) return { ok: false, error: "Subscriber not found." };
      break;
    }
  }

  revalidateAdminShell(input.section);
  if (input.redirectToList !== false) {
    redirect(`/admin/${input.section}`);
  }
  return {
    ok: true,
    id: input.id,
    message: "Record deleted.",
  };
}
