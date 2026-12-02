import type {
  BlendInput,
  ComparisonInput,
  CorrectionInput,
  GlossaryTermInput,
  GoalInput,
  PeptideInput,
  PersonInput,
  PostInput,
  RegulatoryEntryInput,
} from "@/lib/schemas/index";
import type { PrePublishDocumentInput } from "@/lib/admin/pre-publish";

/**
 * Pure mappers that translate each validated collection payload into the
 * uniform `PrePublishDocumentInput` checked by `runPrePublishChecklist()`.
 * Shared by both live admin forms and server-side publish actions.
 */

export function peptideToChecklistInput(
  data: Partial<PeptideInput>,
): PrePublishDocumentInput {
  return {
    entityType: "peptides",
    title: data.name ?? "",
    metaDescription: data.metaDescription ?? "",
    markdown: data.body ?? "",
    additionalProse: [
      data.summary,
      data.mechanism,
      data.evidenceSummary,
      data.legalAccessSummary,
      ...(data.keyTakeaways ?? []),
      ...(data.contraindications ?? []),
    ],
    sourceUrls: (data.labelDoses ?? []).map((d) => d.sourceUrl),
    faqs: data.faqs ?? [],
    reviewer: data.reviewer ?? null,
    lastReviewed: data.lastReviewed ?? null,
    requiredSections: [
      { label: "Summary", value: data.summary },
      { label: "Mechanism", value: data.mechanism },
      { label: "Half-life", value: data.halfLife },
    ],
  };
}

export function blendToChecklistInput(
  data: Partial<BlendInput>,
): PrePublishDocumentInput {
  return {
    entityType: "blends",
    title: data.name ?? "",
    metaDescription: data.metaDescription ?? "",
    markdown: data.notes ?? "",
    additionalProse: [data.summary],
    faqs: data.faqs ?? [],
    reviewer: data.reviewer ?? null,
    lastReviewed: data.lastReviewed ?? null,
    requiredSections: [{ label: "Summary", value: data.summary }],
  };
}

export function goalToChecklistInput(
  data: Partial<GoalInput>,
): PrePublishDocumentInput {
  return {
    entityType: "goals",
    title: data.name ?? "",
    metaDescription: data.metaDescription ?? "",
    markdown: data.body ?? "",
    additionalProse: [data.intro],
    faqs: data.faqs ?? [],
    reviewer: data.reviewer ?? null,
    lastReviewed: data.lastReviewed ?? null,
    requiredSections: [{ label: "Intro", value: data.intro }],
  };
}

export function comparisonToChecklistInput(
  data: Partial<ComparisonInput>,
): PrePublishDocumentInput {
  return {
    entityType: "comparisons",
    title: data.title ?? "",
    metaDescription: data.metaDescription ?? "",
    markdown: data.body ?? "",
    additionalProse: [data.verdictSummary],
    faqs: data.faqs ?? [],
    reviewer: data.reviewer ?? null,
    lastReviewed: data.lastReviewed ?? null,
    requiredSections: [
      { label: "Direct-answer verdict", value: data.verdictSummary },
    ],
  };
}

export function glossaryToChecklistInput(
  data: Partial<GlossaryTermInput>,
): PrePublishDocumentInput {
  return {
    entityType: "glossary",
    title: data.term ?? "",
    metaDescription: data.metaDescription ?? "",
    markdown: data.body ?? "",
    additionalProse: [data.definition, data.workedExample],
    faqs: data.faqs ?? [],
    reviewer: data.reviewer ?? null,
    lastReviewed: data.lastReviewed ?? null,
    requiredSections: [{ label: "Definition", value: data.definition }],
  };
}

export function postToChecklistInput(
  data: Partial<PostInput>,
): PrePublishDocumentInput {
  return {
    entityType: "posts",
    title: data.title ?? "",
    metaDescription: data.metaDescription ?? "",
    markdown: data.body ?? "",
    additionalProse: [data.dek, ...(data.keyTakeaways ?? [])],
    faqs: data.faqs ?? [],
    reviewer: data.reviewer ?? null,
    lastReviewed: data.lastReviewed ?? null,
    requiredSections: [{ label: "Dek", value: data.dek }],
  };
}

export function regulatoryToChecklistInput(
  data: Partial<RegulatoryEntryInput>,
): PrePublishDocumentInput {
  return {
    entityType: "regulatory",
    title: data.slug ?? "",
    additionalProse: [
      data.fdaStatus,
      data.compounding503A,
      data.compounding503B,
      data.compoundingSummary,
      data.wadaStatus,
      ...(data.countryNotes ?? []).map((n) => n.note),
      ...(data.changeLog ?? []).map((c) => c.summary),
    ],
    sourceUrls: [
      data.sourceUrl,
      ...(data.countryNotes ?? []).map((n) => n.sourceUrl),
      ...(data.changeLog ?? []).map((c) => c.sourceUrl),
    ],
    requiredSections: [
      { label: "Regulatory status detail", value: data.fdaStatus },
      { label: "Compounding summary", value: data.compoundingSummary },
      { label: "Source URL", value: data.sourceUrl },
    ],
  };
}

export function personToChecklistInput(
  data: Partial<PersonInput>,
): PrePublishDocumentInput {
  return {
    entityType: "people",
    title: data.name ?? "",
    additionalProse: [data.bio, data.conflicts, data.jobTitle],
    nonSourceUrls: [data.licenceLookupUrl],
    requiredSections: [
      { label: "Name", value: data.name },
      { label: "Bio", value: data.bio },
      ...(data.role === "reviewer" || data.role === "both"
        ? [{ label: "Reviewer credentials", value: data.credentials }]
        : []),
    ],
  };
}

export function correctionToChecklistInput(
  data: Partial<CorrectionInput>,
): PrePublishDocumentInput {
  return {
    entityType: "corrections",
    title: data.pageTitle ?? data.page ?? "",
    additionalProse: [data.summary],
    requiredSections: [
      { label: "Page path", value: data.page },
      { label: "Correction summary", value: data.summary },
    ],
  };
}
