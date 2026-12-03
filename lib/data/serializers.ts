import type { Types } from "mongoose";
import type {
  BlendDocument,
  ComparisonDocument,
  CorrectionDocument,
  GlossaryTermDocument,
  GoalDocument,
  PeptideDocument,
  PersonDocument,
  PostDocument,
  RedirectDocument,
  RegulatoryEntryDocument,
  SitePageDocument,
  StudyDocument,
} from "@/lib/models/index";
import type {
  BlendDetailDTO,
  BlendSummaryDTO,
  ComparisonDetailDTO,
  ComparisonSummaryDTO,
  CorrectionDTO,
  GlossaryTermDetailDTO,
  GlossaryTermSummaryDTO,
  GoalDetailDTO,
  GoalPeptideRowDTO,
  GoalRefDTO,
  GoalSummaryDTO,
  PeptideDetailDTO,
  PeptideSummaryDTO,
  PersonDTO,
  PersonSummaryDTO,
  PostDetailDTO,
  PostSummaryDTO,
  RedirectRuleDTO,
  RegulatoryEntryDTO,
  SitePageDTO,
  StudyDTO,
} from "@/lib/data/types";
import {
  estimateReadingTimeMinutes,
  sortPeptidesApprovedFirst,
  toIsoString,
} from "@/lib/data/formatters";
import type { EvidenceGrade } from "@/lib/schemas/index";

function idToString(id: Types.ObjectId | string): string {
  return typeof id === "string" ? id : id.toHexString();
}

function isPopulatedDoc<T extends { _id: Types.ObjectId | string }>(
  value: unknown,
): value is T {
  return (
    typeof value === "object" &&
    value !== null &&
    "_id" in value &&
    Object.keys(value).length > 1
  );
}

function isPublishedOrUnscoped(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  if (!("status" in value)) return true;
  return (value as { status?: string }).status === "published";
}

function extractPopulatedDocs<T extends { _id: Types.ObjectId | string }>(
  items: readonly unknown[] | undefined,
  requirePublished = true,
): T[] {
  if (!Array.isArray(items)) return [];
  const results: T[] = [];
  for (const item of items) {
    if (!isPopulatedDoc<T>(item)) continue;
    if (requirePublished && !isPublishedOrUnscoped(item)) continue;
    results.push(item);
  }
  return results;
}

export function serializePersonSummary(
  doc: PersonDocument | null | undefined,
): PersonSummaryDTO | null {
  if (!doc || !isPopulatedDoc<PersonDocument>(doc) || !isPublishedOrUnscoped(doc)) {
    return null;
  }
  return {
    id: idToString(doc._id),
    name: doc.name,
    slug: doc.slug,
    role: doc.role,
    credentials: doc.credentials,
    jobTitle: doc.jobTitle,
    licenceNumber: doc.licenceNumber,
    licenceLookupUrl: doc.licenceLookupUrl,
    photo: doc.photo
      ? {
          publicId: doc.photo.publicId,
          alt: doc.photo.alt,
          width: doc.photo.width,
          height: doc.photo.height,
          caption: doc.photo.caption,
        }
      : null,
  };
}

export function serializePerson(doc: PersonDocument): PersonDTO {
  return {
    id: idToString(doc._id),
    name: doc.name,
    slug: doc.slug,
    role: doc.role,
    credentials: doc.credentials,
    jobTitle: doc.jobTitle,
    licenceNumber: doc.licenceNumber,
    licenceLookupUrl: doc.licenceLookupUrl,
    photo: doc.photo
      ? {
          publicId: doc.photo.publicId,
          alt: doc.photo.alt,
          width: doc.photo.width,
          height: doc.photo.height,
          caption: doc.photo.caption,
        }
      : null,
    bio: doc.bio,
    conflicts: doc.conflicts,
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeStudy(doc: StudyDocument): StudyDTO {
  return {
    id: idToString(doc._id),
    title: doc.title,
    slug: doc.slug,
    shortName: doc.shortName,
    authors: doc.authors,
    journal: doc.journal,
    year: doc.year,
    type: doc.type,
    sampleSize: doc.sampleSize,
    finding: doc.finding,
    pmid: doc.pmid ?? null,
    doi: doc.doi ?? null,
    url: doc.url,
    sample: Boolean(doc.sample),
  };
}

export function serializeRegulatoryEntry(
  doc: RegulatoryEntryDocument,
  peptideFallback?: {
    id: string;
    slug: string;
    name: string;
    evidenceGrade: EvidenceGrade;
  },
): RegulatoryEntryDTO {
  const populatedPeptide = isPopulatedDoc<PeptideDocument>(doc.peptide)
    ? doc.peptide
    : null;

  return {
    id: idToString(doc._id),
    slug: doc.slug,
    peptideId: populatedPeptide
      ? idToString(populatedPeptide._id)
      : (peptideFallback?.id ?? idToString(doc.peptide)),
    peptideSlug: populatedPeptide?.slug ?? peptideFallback?.slug ?? doc.slug,
    peptideName: populatedPeptide?.name ?? peptideFallback?.name ?? doc.slug,
    evidenceGrade:
      populatedPeptide?.evidenceGrade ?? peptideFallback?.evidenceGrade ?? "D",
    legalStatus: doc.legalStatus,
    fdaStatus: doc.fdaStatus,
    approvedBrands: [...(doc.approvedBrands ?? [])],
    compounding503A: doc.compounding503A,
    compounding503B: doc.compounding503B,
    compoundingSummary: doc.compoundingSummary,
    rxRequired: Boolean(doc.rxRequired),
    wadaStatus: doc.wadaStatus,
    countryNotes: (doc.countryNotes ?? []).map((note) => ({
      region: note.region,
      note: note.note,
      sourceUrl: note.sourceUrl,
    })),
    sourceUrl: doc.sourceUrl,
    sourceTitle: doc.sourceTitle,
    checkedDate: toIsoString(doc.checkedDate) ?? new Date(0).toISOString(),
    changeLog: [...(doc.changeLog ?? [])]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .map((item) => ({
        date: toIsoString(item.date) ?? new Date(0).toISOString(),
        field: item.field,
        from: item.from,
        to: item.to,
        sourceUrl: item.sourceUrl,
        summary: item.summary,
      })),
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializePeptideSummary(
  doc: PeptideDocument,
): PeptideSummaryDTO {
  return {
    id: idToString(doc._id),
    name: doc.name,
    slug: doc.slug,
    aliases: [...(doc.aliases ?? [])],
    category: doc.category,
    isPeptide: doc.isPeptide,
    chemicalClass: doc.chemicalClass,
    summary: doc.summary,
    evidenceGrade: doc.evidenceGrade,
    legalStatus: doc.legalStatus,
    routes: [...(doc.routes ?? [])],
    halfLife: doc.halfLife,
    wadaStatus: doc.wadaStatus,
    rxRequired: Boolean(doc.rxRequired),
    popularRank: doc.popularRank ?? null,
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializePeptideDetail(doc: PeptideDocument): PeptideDetailDTO {
  const summary = serializePeptideSummary(doc);

  const regulatoryDoc =
    isPopulatedDoc<RegulatoryEntryDocument>(doc.regulatoryEntry) &&
    isPublishedOrUnscoped(doc.regulatoryEntry)
      ? doc.regulatoryEntry
      : null;

  const goals: GoalRefDTO[] = extractPopulatedDocs<GoalDocument>(
    doc.goals,
    true,
  ).map((goal) => ({
    id: idToString(goal._id),
    name: goal.name,
    slug: goal.slug,
  }));

  const relatedPeptides = sortPeptidesApprovedFirst(
    extractPopulatedDocs<PeptideDocument>(doc.relatedPeptides, true).map(
      serializePeptideSummary,
    ),
  );

  const studies = extractPopulatedDocs<StudyDocument>(doc.studies, false)
    .map(serializeStudy)
    .sort((a, b) => b.year - a.year);

  return {
    ...summary,
    metaDescription: doc.metaDescription,
    keyTakeaways: [...(doc.keyTakeaways ?? [])],
    mechanism: doc.mechanism,
    body: doc.body,
    evidenceSummary: doc.evidenceSummary,
    storageDry: doc.storageDry,
    storageMixed: doc.storageMixed,
    reconstitutionPreset: doc.reconstitutionPreset
      ? {
          vialMg: doc.reconstitutionPreset.vialMg,
          waterMl: doc.reconstitutionPreset.waterMl,
          targetDoseMcg: doc.reconstitutionPreset.targetDoseMcg,
          syringeType: doc.reconstitutionPreset.syringeType,
          notes: doc.reconstitutionPreset.notes,
        }
      : null,
    labelDoses: (doc.labelDoses ?? []).map((item) => ({
      indication: item.indication,
      dose: item.dose,
      schedule: item.schedule,
      route: item.route,
      citation: item.citation,
      sourceUrl: item.sourceUrl,
    })),
    studyDoseRanges: (doc.studyDoseRanges ?? []).map((item) => ({
      context: item.context,
      doseRange: item.doseRange,
      frequency: item.frequency,
      route: item.route,
      citation: item.citation,
      pmid: item.pmid,
      doi: item.doi,
    })),
    sideEffects: (doc.sideEffects ?? []).map((item) => ({
      name: item.name,
      frequency: item.frequency,
      severity: item.severity,
      notes: item.notes,
    })),
    contraindications: [...(doc.contraindications ?? [])],
    interactions: (doc.interactions ?? []).map((item) => ({
      substance: item.substance,
      severity: item.severity,
      mechanism: item.mechanism,
      citation: item.citation,
    })),
    regulatoryEntry: regulatoryDoc
      ? serializeRegulatoryEntry(regulatoryDoc, {
          id: summary.id,
          slug: summary.slug,
          name: summary.name,
          evidenceGrade: summary.evidenceGrade,
        })
      : null,
    priceRanges: (doc.priceRanges ?? []).map((item) => ({
      channel: item.channel,
      lowUsd: item.lowUsd,
      highUsd: item.highUsd,
      unit: item.unit,
      notes: item.notes,
      sourceUrl: item.sourceUrl,
      sourceLabel: item.sourceLabel,
    })),
    priceCheckedDate: toIsoString(doc.priceCheckedDate),
    costNotes: doc.costNotes,
    costMetaDescription: doc.costMetaDescription,
    halfLifeData: doc.halfLifeData
      ? {
          hours: doc.halfLifeData.hours,
          citation: doc.halfLifeData.citation,
          sourceUrl: doc.halfLifeData.sourceUrl,
          pmid: doc.halfLifeData.pmid,
          doi: doc.halfLifeData.doi,
          notes: doc.halfLifeData.notes,
        }
      : null,
    mixedShelfLife: (doc.mixedShelfLife ?? []).map((item) => ({
      condition: item.condition,
      days: item.days,
      citation: item.citation,
      sourceUrl: item.sourceUrl,
      pmid: item.pmid,
      doi: item.doi,
      notes: item.notes,
    })),
    perVialNotes: (doc.perVialNotes ?? []).map((item) => ({
      vialMg: item.vialMg,
      waterMl: item.waterMl,
      targetDoseMcg: item.targetDoseMcg,
      syringeType: item.syringeType,
      metaDescription: item.metaDescription,
      notes: item.notes ?? "",
      status: item.status ?? "draft",
    })),
    legalAccessSummary: doc.legalAccessSummary,
    goals,
    relatedPeptides,
    studies,
    faqs: (doc.faqs ?? []).map((faq) => ({
      question: faq.question,
      answer: faq.answer,
    })),
    author: serializePersonSummary(doc.author as unknown as PersonDocument | null),
    reviewer: serializePersonSummary(
      doc.reviewer as unknown as PersonDocument | null,
    ),
    lastReviewed: toIsoString(doc.lastReviewed),
    createdAt: toIsoString(doc.createdAt) ?? new Date(0).toISOString(),
  };
}

export function serializeGoalSummary(
  doc: GoalDocument,
  publishedPeptideCount?: number,
): GoalSummaryDTO {
  const populatedPublished = (doc.peptides ?? []).filter(
    (item) =>
      isPopulatedDoc<PeptideDocument>(item) && isPublishedOrUnscoped(item),
  );

  return {
    id: idToString(doc._id),
    name: doc.name,
    slug: doc.slug,
    intro: doc.intro,
    displayOrder: doc.displayOrder ?? 0,
    peptideCount: publishedPeptideCount ?? populatedPublished.length,
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeGoalPeptideRow(
  doc: PeptideDocument,
): GoalPeptideRowDTO {
  const summary = serializePeptideSummary(doc);
  const studies = extractPopulatedDocs<StudyDocument>(doc.studies, false)
    .map(serializeStudy)
    .sort((a, b) => b.year - a.year);

  return {
    ...summary,
    priceRanges: (doc.priceRanges ?? []).map((item) => ({
      channel: item.channel,
      lowUsd: item.lowUsd,
      highUsd: item.highUsd,
      unit: item.unit,
      notes: item.notes,
    })),
    priceCheckedDate: toIsoString(doc.priceCheckedDate),
    reconstitutionPreset: doc.reconstitutionPreset
      ? {
          vialMg: doc.reconstitutionPreset.vialMg,
          waterMl: doc.reconstitutionPreset.waterMl,
          targetDoseMcg: doc.reconstitutionPreset.targetDoseMcg,
          syringeType: doc.reconstitutionPreset.syringeType,
          notes: doc.reconstitutionPreset.notes,
        }
      : null,
    studies,
  };
}

export function serializeGoalDetail(doc: GoalDocument): GoalDetailDTO {
  const peptides = sortPeptidesApprovedFirst(
    extractPopulatedDocs<PeptideDocument>(doc.peptides, true).map(
      serializeGoalPeptideRow,
    ),
  );

  const relatedGoals: GoalRefDTO[] = extractPopulatedDocs<GoalDocument>(
    doc.relatedGoals,
    true,
  ).map((goal) => ({
    id: idToString(goal._id),
    name: goal.name,
    slug: goal.slug,
  }));

  return {
    ...serializeGoalSummary(doc, peptides.length),
    metaDescription: doc.metaDescription,
    body: doc.body,
    peptides,
    relatedGoals,
    faqs: (doc.faqs ?? []).map((faq) => ({
      question: faq.question,
      answer: faq.answer,
    })),
    author: serializePersonSummary(doc.author as unknown as PersonDocument | null),
    reviewer: serializePersonSummary(
      doc.reviewer as unknown as PersonDocument | null,
    ),
    lastReviewed: toIsoString(doc.lastReviewed),
  };
}

export function serializeComparisonSummary(
  doc: ComparisonDocument,
): ComparisonSummaryDTO | null {
  if (
    !isPopulatedDoc<PeptideDocument>(doc.peptideA) ||
    !isPopulatedDoc<PeptideDocument>(doc.peptideB) ||
    !isPublishedOrUnscoped(doc.peptideA) ||
    !isPublishedOrUnscoped(doc.peptideB)
  ) {
    return null;
  }

  return {
    id: idToString(doc._id),
    title: doc.title,
    slug: doc.slug,
    verdictSummary: doc.verdictSummary,
    peptideA: serializePeptideSummary(doc.peptideA),
    peptideB: serializePeptideSummary(doc.peptideB),
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeComparisonDetail(
  doc: ComparisonDocument,
): ComparisonDetailDTO | null {
  if (
    !isPopulatedDoc<PeptideDocument>(doc.peptideA) ||
    !isPopulatedDoc<PeptideDocument>(doc.peptideB) ||
    !isPublishedOrUnscoped(doc.peptideA) ||
    !isPublishedOrUnscoped(doc.peptideB)
  ) {
    return null;
  }

  const relatedComparisons = extractPopulatedDocs<ComparisonDocument>(
    doc.relatedComparisons,
    true,
  ).map((comp) => ({
    id: idToString(comp._id),
    title: comp.title,
    slug: comp.slug,
  }));

  return {
    id: idToString(doc._id),
    title: doc.title,
    slug: doc.slug,
    verdictSummary: doc.verdictSummary,
    peptideA: serializePeptideDetail(doc.peptideA),
    peptideB: serializePeptideDetail(doc.peptideB),
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
    metaDescription: doc.metaDescription,
    body: doc.body,
    faqs: (doc.faqs ?? []).map((faq) => ({
      question: faq.question,
      answer: faq.answer,
    })),
    relatedComparisons,
    author: serializePersonSummary(doc.author as unknown as PersonDocument | null),
    reviewer: serializePersonSummary(
      doc.reviewer as unknown as PersonDocument | null,
    ),
    lastReviewed: toIsoString(doc.lastReviewed),
  };
}

export function serializeBlendSummary(doc: BlendDocument): BlendSummaryDTO {
  const components = (doc.components ?? [])
    .filter(
      (component) =>
        isPopulatedDoc<PeptideDocument>(component.peptide) &&
        isPublishedOrUnscoped(component.peptide),
    )
    .map((component) => ({
      peptide: serializePeptideSummary(
        component.peptide as unknown as PeptideDocument,
      ),
      mg: component.mg,
    }));

  return {
    id: idToString(doc._id),
    name: doc.name,
    slug: doc.slug,
    summary: doc.summary,
    commonVialSizes: [...(doc.commonVialSizes ?? [])],
    components,
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeBlendDetail(doc: BlendDocument): BlendDetailDTO {
  const summary = serializeBlendSummary(doc);
  return {
    ...summary,
    metaDescription: doc.metaDescription,
    notes: doc.notes,
    combinationEvidence: doc.combinationEvidence,
    studies: extractPopulatedDocs<StudyDocument>(doc.studies, false)
      .map(serializeStudy)
      .sort((a, b) => b.year - a.year),
    hiddenComponentCount: Math.max(
      0,
      (doc.components ?? []).length - summary.components.length,
    ),
    faqs: (doc.faqs ?? []).map((faq) => ({
      question: faq.question,
      answer: faq.answer,
    })),
    author: serializePersonSummary(doc.author as unknown as PersonDocument | null),
    reviewer: serializePersonSummary(
      doc.reviewer as unknown as PersonDocument | null,
    ),
    lastReviewed: toIsoString(doc.lastReviewed),
  };
}

export function serializeGlossarySummary(
  doc: GlossaryTermDocument,
): GlossaryTermSummaryDTO {
  return {
    id: idToString(doc._id),
    term: doc.term,
    slug: doc.slug,
    aka: [...(doc.aka ?? [])],
    definition: doc.definition,
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeGlossaryDetail(
  doc: GlossaryTermDocument,
): GlossaryTermDetailDTO {
  const related = extractPopulatedDocs<GlossaryTermDocument>(
    doc.related,
    true,
  ).map(serializeGlossarySummary);

  return {
    ...serializeGlossarySummary(doc),
    metaDescription: doc.metaDescription,
    body: doc.body,
    workedExample: doc.workedExample,
    related,
    faqs: (doc.faqs ?? []).map((faq) => ({
      question: faq.question,
      answer: faq.answer,
    })),
    author: serializePersonSummary(doc.author as unknown as PersonDocument | null),
    reviewer: serializePersonSummary(
      doc.reviewer as unknown as PersonDocument | null,
    ),
    lastReviewed: toIsoString(doc.lastReviewed),
  };
}

export function serializePostSummary(doc: PostDocument): PostSummaryDTO {
  return {
    id: idToString(doc._id),
    title: doc.title,
    slug: doc.slug,
    type: doc.type,
    dek: doc.dek,
    coverImage: doc.coverImage
      ? {
          publicId: doc.coverImage.publicId,
          alt: doc.coverImage.alt,
          width: doc.coverImage.width,
          height: doc.coverImage.height,
          caption: doc.coverImage.caption,
        }
      : null,
    publishedAt: toIsoString(doc.publishedAt),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
    author: serializePersonSummary(doc.author as unknown as PersonDocument | null),
    reviewer: serializePersonSummary(
      doc.reviewer as unknown as PersonDocument | null,
    ),
    lastReviewed: toIsoString(doc.lastReviewed),
    readingTimeMinutes: estimateReadingTimeMinutes(doc.body),
    sample: Boolean(doc.sample),
  };
}

export function serializePostDetail(doc: PostDocument): PostDetailDTO {
  const relatedPeptides = sortPeptidesApprovedFirst(
    extractPopulatedDocs<PeptideDocument>(doc.relatedPeptides, true).map(
      serializePeptideSummary,
    ),
  );

  const relatedPosts = extractPopulatedDocs<PostDocument>(
    doc.relatedPosts,
    true,
  ).map((post) => ({
    id: idToString(post._id),
    title: post.title,
    slug: post.slug,
    type: post.type,
    dek: post.dek,
  }));

  const studies = extractPopulatedDocs<StudyDocument>(doc.studies, false)
    .map(serializeStudy)
    .sort((a, b) => b.year - a.year);

  return {
    ...serializePostSummary(doc),
    metaDescription: doc.metaDescription,
    keyTakeaways: [...(doc.keyTakeaways ?? [])],
    body: doc.body,
    relatedPeptides,
    relatedPosts,
    faqs: (doc.faqs ?? []).map((faq) => ({
      question: faq.question,
      answer: faq.answer,
    })),
    studies,
  };
}

export function serializeSitePage(doc: SitePageDocument): SitePageDTO {
  return {
    id: idToString(doc._id),
    title: doc.title,
    slug: doc.slug,
    eyebrow: doc.eyebrow,
    subtitle: doc.subtitle,
    metaDescription: doc.metaDescription,
    category: doc.category,
    body: doc.body,
    faqs: (doc.faqs ?? []).map((faq) => ({
      question: faq.question,
      answer: faq.answer,
    })),
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeCorrection(doc: CorrectionDocument): CorrectionDTO {
  return {
    id: idToString(doc._id),
    slug: doc.slug,
    page: doc.page,
    pageTitle: doc.pageTitle,
    date: toIsoString(doc.date) ?? new Date(0).toISOString(),
    summary: doc.summary,
    sample: Boolean(doc.sample),
    updatedAt: toIsoString(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeRedirect(doc: RedirectDocument): RedirectRuleDTO {
  return {
    from: doc.from,
    to: doc.to,
    code: doc.code,
  };
}
