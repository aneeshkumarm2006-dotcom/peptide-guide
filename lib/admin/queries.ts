import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db";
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
import { ADMIN_LIST_PAGE_SIZE } from "@/lib/admin/config";
import type { AdminSectionKey } from "@/lib/admin/sections";
import { toDateOnlyString } from "@/lib/data/formatters";
import type { LegalStatus } from "@/lib/schemas/common";

export type AdminListSort = "updated_desc" | "updated_asc" | "title_asc";

export interface AdminListParams {
  q?: string;
  status?: string;
  type?: string;
  sort?: AdminListSort;
  page?: number;
  pageSize?: number;
}

export interface AdminListRow {
  id: string;
  title: string;
  subtitle?: string;
  status?: string;
  badges?: Array<{
    label: string;
    variant:
      | "neutral"
      | "primary"
      | "teal"
      | "approved"
      | "compoundable"
      | "warning"
      | "destructive";
  }>;
  meta?: string;
  reviewedAt?: string | null;
  updatedAt: string;
  editHref: string;
}

export interface AdminListResult {
  items: AdminListRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ReferenceOption {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
  legalStatus?: LegalStatus;
}

export interface AdminReferenceBundle {
  peptides: ReferenceOption[];
  goals: ReferenceOption[];
  studies: ReferenceOption[];
  regulatory: ReferenceOption[];
  people: ReferenceOption[];
  reviewers: ReferenceOption[];
  authors: ReferenceOption[];
  glossary: ReferenceOption[];
  posts: ReferenceOption[];
  comparisons: ReferenceOption[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function legalStatusBadge(status: LegalStatus): {
  label: string;
  variant: "approved" | "compoundable" | "warning" | "destructive";
} {
  switch (status) {
    case "approved":
      return { label: "Approved", variant: "approved" };
    case "compoundable":
      return { label: "Compoundable", variant: "compoundable" };
    case "research-only":
      return { label: "Research only", variant: "warning" };
    case "restricted":
      return { label: "Restricted", variant: "destructive" };
  }
}

export function normalizeListSort(raw?: string): AdminListSort {
  if (raw === "updated_asc" || raw === "title_asc") return raw;
  return "updated_desc";
}

export function normalizePageNumber(raw?: string | number): number {
  const parsed = typeof raw === "number" ? raw : Number.parseInt(raw ?? "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return parsed;
}

export async function listAdminCollection(
  section: AdminSectionKey,
  params: AdminListParams = {},
): Promise<AdminListResult> {
  await connectToDatabase();

  const q = params.q?.trim() ?? "";
  const status = params.status?.trim() ?? "";
  const type = params.type?.trim() ?? "";
  const sort = normalizeListSort(params.sort);
  const pageSize = params.pageSize ?? ADMIN_LIST_PAGE_SIZE;
  const requestedPage = normalizePageNumber(params.page);
  const regex = q ? new RegExp(escapeRegex(q), "i") : null;

  const buildSort = (titleField: string): Record<string, 1 | -1> => {
    if (sort === "updated_asc") return { updatedAt: 1, _id: 1 };
    if (sort === "title_asc") return { [titleField]: 1, updatedAt: -1 };
    return { updatedAt: -1, _id: -1 };
  };

  const paginate = async <TDoc,>(
    countFn: () => Promise<number>,
    findFn: (skip: number, limit: number) => Promise<TDoc[]>,
    mapRow: (doc: TDoc) => AdminListRow,
  ): Promise<AdminListResult> => {
    const total = await countFn();
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const skip = (page - 1) * pageSize;
    const docs = await findFn(skip, pageSize);
    return {
      items: docs.map(mapRow),
      total,
      page,
      pageSize,
      totalPages,
    };
  };

  switch (section) {
    case "peptides": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (regex) {
        filter.$or = [
          { name: regex },
          { slug: regex },
          { aliases: regex },
          { category: regex },
        ];
      }
      return paginate(
        () => PeptideModel.countDocuments(filter),
        (skip, limit) =>
          PeptideModel.find(filter)
            .sort(buildSort("name"))
            .skip(skip)
            .limit(limit)
            .select({
              name: 1,
              slug: 1,
              category: 1,
              legalStatus: 1,
              evidenceGrade: 1,
              status: 1,
              lastReviewed: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.name,
          subtitle: `/peptides/${doc.slug}`,
          status: doc.status,
          badges: [
            legalStatusBadge(doc.legalStatus),
            { label: `Grade ${doc.evidenceGrade}`, variant: "primary" },
          ],
          meta: doc.category,
          reviewedAt: toDateOnlyString(doc.lastReviewed),
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/peptides/${doc._id.toHexString()}`,
        }),
      );
    }

    case "blends": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (regex) {
        filter.$or = [{ name: regex }, { slug: regex }, { summary: regex }];
      }
      return paginate(
        () => BlendModel.countDocuments(filter),
        (skip, limit) =>
          BlendModel.find(filter)
            .sort(buildSort("name"))
            .skip(skip)
            .limit(limit)
            .select({
              name: 1,
              slug: 1,
              components: 1,
              status: 1,
              lastReviewed: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.name,
          subtitle: `/peptides/blends/${doc.slug}`,
          status: doc.status,
          meta: `${doc.components.length} components`,
          reviewedAt: toDateOnlyString(doc.lastReviewed),
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/blends/${doc._id.toHexString()}`,
        }),
      );
    }

    case "goals": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (regex) {
        filter.$or = [{ name: regex }, { slug: regex }, { intro: regex }];
      }
      return paginate(
        () => GoalModel.countDocuments(filter),
        (skip, limit) =>
          GoalModel.find(filter)
            .sort(buildSort("name"))
            .skip(skip)
            .limit(limit)
            .select({
              name: 1,
              slug: 1,
              peptides: 1,
              displayOrder: 1,
              status: 1,
              lastReviewed: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.name,
          subtitle: `/categories/${doc.slug}`,
          status: doc.status,
          meta: `${doc.peptides.length} peptides · order #${doc.displayOrder}`,
          reviewedAt: toDateOnlyString(doc.lastReviewed),
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/goals/${doc._id.toHexString()}`,
        }),
      );
    }

    case "comparisons": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (regex) {
        filter.$or = [
          { title: regex },
          { slug: regex },
          { verdictSummary: regex },
        ];
      }
      return paginate(
        () => ComparisonModel.countDocuments(filter),
        (skip, limit) =>
          ComparisonModel.find(filter)
            .sort(buildSort("title"))
            .skip(skip)
            .limit(limit)
            .select({
              title: 1,
              slug: 1,
              status: 1,
              lastReviewed: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.title,
          subtitle: `/compare/${doc.slug}`,
          status: doc.status,
          reviewedAt: toDateOnlyString(doc.lastReviewed),
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/comparisons/${doc._id.toHexString()}`,
        }),
      );
    }

    case "glossary": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (regex) {
        filter.$or = [
          { term: regex },
          { slug: regex },
          { aka: regex },
          { definition: regex },
        ];
      }
      return paginate(
        () => GlossaryTermModel.countDocuments(filter),
        (skip, limit) =>
          GlossaryTermModel.find(filter)
            .sort(buildSort("term"))
            .skip(skip)
            .limit(limit)
            .select({
              term: 1,
              slug: 1,
              aka: 1,
              status: 1,
              lastReviewed: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.term,
          subtitle: `/glossary/${doc.slug}`,
          status: doc.status,
          meta:
            doc.aka.length > 0 ? `AKA: ${doc.aka.slice(0, 2).join(", ")}` : "—",
          reviewedAt: toDateOnlyString(doc.lastReviewed),
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/glossary/${doc._id.toHexString()}`,
        }),
      );
    }

    case "posts": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (type === "guide" || type === "news") filter.type = type;
      if (regex) {
        filter.$or = [{ title: regex }, { slug: regex }, { dek: regex }];
      }
      return paginate(
        () => PostModel.countDocuments(filter),
        (skip, limit) =>
          PostModel.find(filter)
            .sort(buildSort("title"))
            .skip(skip)
            .limit(limit)
            .select({
              title: 1,
              slug: 1,
              type: 1,
              status: 1,
              lastReviewed: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.title,
          subtitle: `/${doc.type === "news" ? "news" : "guides"}/${doc.slug}`,
          status: doc.status,
          badges: [
            {
              label: doc.type === "news" ? "News" : "Guide",
              variant: doc.type === "news" ? "teal" : "primary",
            },
          ],
          reviewedAt: toDateOnlyString(doc.lastReviewed),
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/posts/${doc._id.toHexString()}`,
        }),
      );
    }

    case "pages": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (type === "trust" || type === "legal" || type === "utility") {
        filter.category = type;
      }
      if (regex) {
        filter.$or = [{ title: regex }, { slug: regex }, { subtitle: regex }];
      }
      return paginate(
        () => SitePageModel.countDocuments(filter),
        (skip, limit) =>
          SitePageModel.find(filter)
            .sort(buildSort("title"))
            .skip(skip)
            .limit(limit)
            .select({
              title: 1,
              slug: 1,
              category: 1,
              legalReviewStatus: 1,
              status: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.title,
          subtitle: `/${doc.slug}`,
          status: doc.status,
          badges: [
            {
              label: doc.category,
              variant: doc.category === "legal" ? "warning" : "primary",
            },
            ...(doc.legalReviewStatus
              ? [
                  {
                    label: doc.legalReviewStatus,
                    variant: "warning" as const,
                  },
                ]
              : []),
          ],
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/pages/${doc._id.toHexString()}`,
        }),
      );
    }

    case "studies": {
      const filter: Record<string, unknown> = {};
      if (type && ["RCT", "Observational", "Animal", "In vitro"].includes(type)) {
        filter.type = type;
      }
      if (regex) {
        filter.$or = [
          { title: regex },
          { shortName: regex },
          { slug: regex },
          { pmid: regex },
          { doi: regex },
          { journal: regex },
        ];
      }
      return paginate(
        () => StudyModel.countDocuments(filter),
        (skip, limit) =>
          StudyModel.find(filter)
            .sort(buildSort("title"))
            .skip(skip)
            .limit(limit)
            .select({
              title: 1,
              shortName: 1,
              slug: 1,
              year: 1,
              type: 1,
              pmid: 1,
              doi: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.shortName ? `${doc.shortName} — ${doc.title}` : doc.title,
          subtitle: doc.pmid
            ? `PMID ${doc.pmid}`
            : doc.doi
              ? `DOI ${doc.doi}`
              : doc.slug,
          badges: [
            { label: doc.type, variant: "primary" },
            { label: String(doc.year), variant: "neutral" },
          ],
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/studies/${doc._id.toHexString()}`,
        }),
      );
    }

    case "regulatory": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (
        type &&
        ["approved", "compoundable", "research-only", "restricted"].includes(
          type,
        )
      ) {
        filter.legalStatus = type;
      }
      if (regex) {
        filter.$or = [
          { slug: regex },
          { fdaStatus: regex },
          { wadaStatus: regex },
          { compoundingSummary: regex },
        ];
      }
      return paginate(
        () => RegulatoryEntryModel.countDocuments(filter),
        (skip, limit) =>
          RegulatoryEntryModel.find(filter)
            .sort(buildSort("slug"))
            .skip(skip)
            .limit(limit)
            .populate({ path: "peptide", select: { name: 1, slug: 1 } })
            .select({
              slug: 1,
              peptide: 1,
              legalStatus: 1,
              checkedDate: 1,
              changeLog: 1,
              status: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => {
          const pep = doc.peptide as unknown as {
            name?: string;
            slug?: string;
          } | null;
          return {
            id: doc._id.toHexString(),
            title: pep?.name ?? doc.slug,
            subtitle: `/${doc.slug}`,
            status: doc.status,
            badges: [legalStatusBadge(doc.legalStatus)],
            meta: `${doc.changeLog.length} log entries · checked ${toDateOnlyString(doc.checkedDate) ?? "—"}`,
            updatedAt: doc.updatedAt.toISOString(),
            editHref: `/admin/regulatory/${doc._id.toHexString()}`,
          };
        },
      );
    }

    case "people": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (type && ["author", "reviewer", "both"].includes(type)) {
        filter.role = type;
      }
      if (regex) {
        filter.$or = [
          { name: regex },
          { slug: regex },
          { credentials: regex },
          { jobTitle: regex },
        ];
      }
      return paginate(
        () => PersonModel.countDocuments(filter),
        (skip, limit) =>
          PersonModel.find(filter)
            .sort(buildSort("name"))
            .skip(skip)
            .limit(limit)
            .select({
              name: 1,
              slug: 1,
              role: 1,
              credentials: 1,
              status: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.credentials ? `${doc.name}, ${doc.credentials}` : doc.name,
          subtitle: `/${doc.slug}`,
          status: doc.status,
          badges: [{ label: doc.role, variant: "teal" }],
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/people/${doc._id.toHexString()}`,
        }),
      );
    }

    case "corrections": {
      const filter: Record<string, unknown> = {};
      if (status === "draft" || status === "published") filter.status = status;
      if (regex) {
        filter.$or = [
          { slug: regex },
          { page: regex },
          { pageTitle: regex },
          { summary: regex },
        ];
      }
      return paginate(
        () => CorrectionModel.countDocuments(filter),
        (skip, limit) =>
          CorrectionModel.find(filter)
            .sort(buildSort("page"))
            .skip(skip)
            .limit(limit)
            .select({
              slug: 1,
              page: 1,
              pageTitle: 1,
              date: 1,
              summary: 1,
              status: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.pageTitle ?? doc.page,
          subtitle: `${doc.page} · ${toDateOnlyString(doc.date) ?? "—"}`,
          status: doc.status,
          meta:
            doc.summary.length > 80
              ? `${doc.summary.slice(0, 79)}…`
              : doc.summary,
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/corrections/${doc._id.toHexString()}`,
        }),
      );
    }

    case "redirects": {
      const filter: Record<string, unknown> = {};
      if (regex) {
        filter.$or = [{ from: regex }, { to: regex }, { note: regex }];
      }
      return paginate(
        () => RedirectModel.countDocuments(filter),
        (skip, limit) =>
          RedirectModel.find(filter)
            .sort(buildSort("from"))
            .skip(skip)
            .limit(limit)
            .select({ from: 1, to: 1, code: 1, note: 1, updatedAt: 1 })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.from,
          subtitle: `-> ${doc.to}`,
          badges: [{ label: String(doc.code), variant: "primary" }],
          meta: doc.note ?? "—",
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/redirects/${doc._id.toHexString()}`,
        }),
      );
    }

    case "messages": {
      const filter: Record<string, unknown> = {};
      if (status && ["new", "read", "resolved"].includes(status)) {
        filter.status = status;
      }
      if (type && ["contact", "error-report"].includes(type)) {
        filter.kind = type;
      }
      if (regex) {
        filter.$or = [
          { email: regex },
          { name: regex },
          { subject: regex },
          { pageUrl: regex },
          { body: regex },
        ];
      }
      return paginate(
        () => MessageModel.countDocuments(filter),
        (skip, limit) =>
          MessageModel.find(filter)
            .sort(buildSort("email"))
            .skip(skip)
            .limit(limit)
            .select({
              kind: 1,
              name: 1,
              email: 1,
              subject: 1,
              pageUrl: 1,
              status: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.subject ?? doc.name ?? doc.email,
          subtitle: doc.email,
          status: doc.status,
          badges: [
            {
              label: doc.kind === "error-report" ? "Error report" : "Contact",
              variant: doc.kind === "error-report" ? "warning" : "neutral",
            },
          ],
          meta: doc.pageUrl ?? "—",
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/messages/${doc._id.toHexString()}`,
        }),
      );
    }

    case "subscribers": {
      const filter: Record<string, unknown> = {};
      if (status && ["pending", "confirmed", "unsubscribed"].includes(status)) {
        filter.status = status;
      }
      if (regex) {
        filter.$or = [{ email: regex }, { sourcePage: regex }];
      }
      return paginate(
        () => SubscriberModel.countDocuments(filter),
        (skip, limit) =>
          SubscriberModel.find(filter)
            .sort(buildSort("email"))
            .skip(skip)
            .limit(limit)
            .select({
              email: 1,
              status: 1,
              sourcePage: 1,
              confirmedAt: 1,
              updatedAt: 1,
            })
            .lean(),
        (doc) => ({
          id: doc._id.toHexString(),
          title: doc.email,
          subtitle: doc.sourcePage ?? "Direct",
          status: doc.status,
          meta: doc.confirmedAt
            ? `Confirmed ${toDateOnlyString(doc.confirmedAt)}`
            : "Unconfirmed",
          updatedAt: doc.updatedAt.toISOString(),
          editHref: `/admin/subscribers/${doc._id.toHexString()}`,
        }),
      );
    }
  }
}

function idStr(value: Types.ObjectId | null | undefined): string | null {
  return value ? value.toHexString() : null;
}

function idArr(values: readonly Types.ObjectId[] | undefined): string[] {
  return (values ?? []).map((v) => v.toHexString());
}

/**
 * Loads one document by ObjectId and serializes ObjectIds and Dates into plain
 * JSON values suitable for passing from a Server Component into a Client form.
 */
export async function getAdminDocumentById(
  section: AdminSectionKey,
  id: string,
): Promise<Record<string, unknown> | null> {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  await connectToDatabase();

  switch (section) {
    case "peptides": {
      const doc = await PeptideModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        name: doc.name,
        slug: doc.slug,
        aliases: doc.aliases ?? [],
        category: doc.category,
        isPeptide: doc.isPeptide,
        chemicalClass: doc.chemicalClass ?? "",
        summary: doc.summary,
        metaDescription: doc.metaDescription ?? "",
        keyTakeaways: doc.keyTakeaways ?? [],
        mechanism: doc.mechanism,
        body: doc.body,
        evidenceGrade: doc.evidenceGrade,
        evidenceSummary: doc.evidenceSummary ?? "",
        routes: doc.routes ?? [],
        halfLife: doc.halfLife,
        storageDry: doc.storageDry,
        storageMixed: doc.storageMixed,
        wadaStatus: doc.wadaStatus,
        rxRequired: doc.rxRequired,
        reconstitutionPreset: doc.reconstitutionPreset ?? null,
        labelDoses: doc.labelDoses ?? [],
        studyDoseRanges: doc.studyDoseRanges ?? [],
        sideEffects: doc.sideEffects ?? [],
        contraindications: doc.contraindications ?? [],
        interactions: doc.interactions ?? [],
        legalStatus: doc.legalStatus,
        regulatoryEntry: idStr(doc.regulatoryEntry),
        priceRanges: doc.priceRanges ?? [],
        priceCheckedDate: toDateOnlyString(doc.priceCheckedDate),
        costNotes: doc.costNotes ?? "",
        costMetaDescription: doc.costMetaDescription ?? "",
        halfLifeData: doc.halfLifeData ?? null,
        mixedShelfLife: doc.mixedShelfLife ?? [],
        perVialNotes: doc.perVialNotes ?? [],
        legalAccessSummary: doc.legalAccessSummary ?? "",
        goals: idArr(doc.goals),
        relatedPeptides: idArr(doc.relatedPeptides),
        studies: idArr(doc.studies),
        faqs: doc.faqs ?? [],
        author: idStr(doc.author),
        reviewer: idStr(doc.reviewer),
        lastReviewed: toDateOnlyString(doc.lastReviewed),
        status: doc.status,
        popularRank: doc.popularRank ?? null,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "blends": {
      const doc = await BlendModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        name: doc.name,
        slug: doc.slug,
        summary: doc.summary,
        metaDescription: doc.metaDescription ?? "",
        components: (doc.components ?? []).map((c) => ({
          peptide: c.peptide.toHexString(),
          mg: c.mg,
        })),
        commonVialSizes: doc.commonVialSizes ?? [],
        notes: doc.notes,
        combinationEvidence: doc.combinationEvidence ?? "",
        studies: idArr(doc.studies),
        faqs: doc.faqs ?? [],
        author: idStr(doc.author),
        reviewer: idStr(doc.reviewer),
        lastReviewed: toDateOnlyString(doc.lastReviewed),
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "goals": {
      const doc = await GoalModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        name: doc.name,
        slug: doc.slug,
        intro: doc.intro,
        metaDescription: doc.metaDescription ?? "",
        body: doc.body,
        peptides: idArr(doc.peptides),
        relatedGoals: idArr(doc.relatedGoals),
        faqs: doc.faqs ?? [],
        displayOrder: doc.displayOrder ?? 0,
        author: idStr(doc.author),
        reviewer: idStr(doc.reviewer),
        lastReviewed: toDateOnlyString(doc.lastReviewed),
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "comparisons": {
      const doc = await ComparisonModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        title: doc.title,
        slug: doc.slug,
        peptideA: doc.peptideA.toHexString(),
        peptideB: doc.peptideB.toHexString(),
        metaDescription: doc.metaDescription ?? "",
        verdictSummary: doc.verdictSummary,
        body: doc.body,
        faqs: doc.faqs ?? [],
        relatedComparisons: idArr(doc.relatedComparisons),
        author: idStr(doc.author),
        reviewer: idStr(doc.reviewer),
        lastReviewed: toDateOnlyString(doc.lastReviewed),
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "glossary": {
      const doc = await GlossaryTermModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        term: doc.term,
        slug: doc.slug,
        aka: doc.aka ?? [],
        definition: doc.definition,
        metaDescription: doc.metaDescription ?? "",
        body: doc.body,
        workedExample: doc.workedExample ?? "",
        related: idArr(doc.related),
        faqs: doc.faqs ?? [],
        author: idStr(doc.author),
        reviewer: idStr(doc.reviewer),
        lastReviewed: toDateOnlyString(doc.lastReviewed),
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "posts": {
      const doc = await PostModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        title: doc.title,
        slug: doc.slug,
        type: doc.type,
        dek: doc.dek,
        metaDescription: doc.metaDescription ?? "",
        keyTakeaways: doc.keyTakeaways ?? [],
        body: doc.body,
        coverImage: doc.coverImage ?? null,
        author: idStr(doc.author),
        reviewer: idStr(doc.reviewer),
        relatedPeptides: idArr(doc.relatedPeptides),
        relatedPosts: idArr(doc.relatedPosts),
        studies: idArr(doc.studies),
        publishedAt: toDateOnlyString(doc.publishedAt),
        lastReviewed: toDateOnlyString(doc.lastReviewed),
        faqs: doc.faqs ?? [],
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "pages": {
      const doc = await SitePageModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        title: doc.title,
        slug: doc.slug,
        eyebrow: doc.eyebrow ?? "",
        subtitle: doc.subtitle,
        metaDescription: doc.metaDescription ?? "",
        category: doc.category,
        body: doc.body,
        faqs: doc.faqs ?? [],
        legalReviewStatus: doc.legalReviewStatus ?? "",
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "studies": {
      const doc = await StudyModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        title: doc.title,
        slug: doc.slug,
        shortName: doc.shortName ?? "",
        authors: doc.authors ?? "",
        journal: doc.journal ?? "",
        year: doc.year,
        type: doc.type,
        sampleSize: doc.sampleSize,
        finding: doc.finding,
        pmid: doc.pmid ?? "",
        doi: doc.doi ?? "",
        url: doc.url ?? "",
        peptides: idArr(doc.peptides),
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "regulatory": {
      const doc = await RegulatoryEntryModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        peptide: doc.peptide.toHexString(),
        slug: doc.slug,
        legalStatus: doc.legalStatus,
        fdaStatus: doc.fdaStatus,
        approvedBrands: doc.approvedBrands ?? [],
        compounding503A: doc.compounding503A,
        compounding503B: doc.compounding503B,
        compoundingSummary: doc.compoundingSummary,
        rxRequired: doc.rxRequired,
        wadaStatus: doc.wadaStatus,
        countryNotes: doc.countryNotes ?? [],
        sourceUrl: doc.sourceUrl,
        sourceTitle: doc.sourceTitle ?? "",
        checkedDate: toDateOnlyString(doc.checkedDate) ?? "",
        changeLog: (doc.changeLog ?? []).map((entry) => ({
          date: toDateOnlyString(entry.date) ?? "",
          field: entry.field,
          from: entry.from,
          to: entry.to,
          sourceUrl: entry.sourceUrl,
          summary: entry.summary ?? "",
        })),
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "people": {
      const doc = await PersonModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        name: doc.name,
        slug: doc.slug,
        role: doc.role,
        credentials: doc.credentials ?? "",
        jobTitle: doc.jobTitle ?? "",
        licenceNumber: doc.licenceNumber ?? "",
        licenceLookupUrl: doc.licenceLookupUrl ?? "",
        bio: doc.bio,
        photo: doc.photo ?? null,
        conflicts: doc.conflicts ?? "None declared.",
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "corrections": {
      const doc = await CorrectionModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        slug: doc.slug,
        page: doc.page,
        pageTitle: doc.pageTitle ?? "",
        date: toDateOnlyString(doc.date) ?? "",
        summary: doc.summary,
        status: doc.status,
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "redirects": {
      const doc = await RedirectModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        from: doc.from,
        to: doc.to,
        code: doc.code,
        note: doc.note ?? "",
        sample: doc.sample ?? false,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "messages": {
      const doc = await MessageModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        kind: doc.kind,
        name: doc.name ?? "",
        email: doc.email,
        pageUrl: doc.pageUrl ?? "",
        subject: doc.subject ?? "",
        body: doc.body,
        status: doc.status,
        ipHash: doc.ipHash ?? "",
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }

    case "subscribers": {
      const doc = await SubscriberModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: doc._id.toHexString(),
        email: doc.email,
        status: doc.status,
        sourcePage: doc.sourcePage ?? "",
        confirmToken: doc.confirmToken,
        unsubscribeToken: doc.unsubscribeToken,
        confirmedAt: toDateOnlyString(doc.confirmedAt),
        unsubscribedAt: toDateOnlyString(doc.unsubscribedAt),
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      };
    }
  }
}

/**
 * Loads only the searchable reference-picker option lists required by a given
 * admin section's editor.
 */
export async function getReferenceOptionsForSection(
  section: AdminSectionKey,
): Promise<AdminReferenceBundle> {
  await connectToDatabase();

  const empty: AdminReferenceBundle = {
    peptides: [],
    goals: [],
    studies: [],
    regulatory: [],
    people: [],
    reviewers: [],
    authors: [],
    glossary: [],
    posts: [],
    comparisons: [],
  };

  const needsPeptides = [
    "peptides",
    "blends",
    "goals",
    "comparisons",
    "posts",
    "studies",
    "regulatory",
  ].includes(section);
  const needsGoals = ["peptides", "goals"].includes(section);
  const needsStudies = ["peptides", "posts", "blends"].includes(section);
  const needsRegulatory = section === "peptides";
  const needsPeople = [
    "peptides",
    "blends",
    "goals",
    "comparisons",
    "glossary",
    "posts",
  ].includes(section);
  const needsGlossary = section === "glossary";
  const needsPosts = section === "posts";
  const needsComparisons = section === "comparisons";

  const [
    peptideDocs,
    goalDocs,
    studyDocs,
    regulatoryDocs,
    personDocs,
    glossaryDocs,
    postDocs,
    comparisonDocs,
  ] = await Promise.all([
    needsPeptides
      ? PeptideModel.find()
          .sort({ name: 1 })
          .select({ name: 1, slug: 1, legalStatus: 1, status: 1 })
          .lean()
      : Promise.resolve([]),
    needsGoals
      ? GoalModel.find()
          .sort({ displayOrder: 1, name: 1 })
          .select({ name: 1, slug: 1, status: 1 })
          .lean()
      : Promise.resolve([]),
    needsStudies
      ? StudyModel.find()
          .sort({ year: -1, title: 1 })
          .select({ title: 1, shortName: 1, year: 1, pmid: 1, type: 1 })
          .lean()
      : Promise.resolve([]),
    needsRegulatory
      ? RegulatoryEntryModel.find()
          .sort({ slug: 1 })
          .select({ slug: 1, legalStatus: 1 })
          .lean()
      : Promise.resolve([]),
    needsPeople
      ? PersonModel.find()
          .sort({ name: 1 })
          .select({ name: 1, slug: 1, role: 1, credentials: 1 })
          .lean()
      : Promise.resolve([]),
    needsGlossary
      ? GlossaryTermModel.find()
          .sort({ term: 1 })
          .select({ term: 1, slug: 1, status: 1 })
          .lean()
      : Promise.resolve([]),
    needsPosts
      ? PostModel.find()
          .sort({ title: 1 })
          .select({ title: 1, slug: 1, type: 1 })
          .lean()
      : Promise.resolve([]),
    needsComparisons
      ? ComparisonModel.find()
          .sort({ title: 1 })
          .select({ title: 1, slug: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  empty.peptides = peptideDocs.map((d) => ({
    id: d._id.toHexString(),
    label: d.name,
    sublabel: `/${d.slug}`,
    badge: d.legalStatus,
    legalStatus: d.legalStatus,
  }));

  empty.goals = goalDocs.map((d) => ({
    id: d._id.toHexString(),
    label: d.name,
    sublabel: `/${d.slug}`,
    badge: d.status,
  }));

  empty.studies = studyDocs.map((d) => ({
    id: d._id.toHexString(),
    label: d.shortName ? `${d.shortName} (${d.year})` : `${d.title} (${d.year})`,
    sublabel: d.pmid ? `PMID ${d.pmid} · ${d.title}` : d.title,
    badge: d.type,
  }));

  empty.regulatory = regulatoryDocs.map((d) => ({
    id: d._id.toHexString(),
    label: d.slug,
    badge: d.legalStatus,
    legalStatus: d.legalStatus,
  }));

  empty.people = personDocs.map((d) => ({
    id: d._id.toHexString(),
    label: d.credentials ? `${d.name}, ${d.credentials}` : d.name,
    sublabel: `/${d.slug}`,
    badge: d.role,
  }));

  empty.reviewers = empty.people.filter(
    (p) => p.badge === "reviewer" || p.badge === "both",
  );
  empty.authors = empty.people.filter(
    (p) => p.badge === "author" || p.badge === "both",
  );

  empty.glossary = glossaryDocs.map((d) => ({
    id: d._id.toHexString(),
    label: d.term,
    sublabel: `/${d.slug}`,
    badge: d.status,
  }));

  empty.posts = postDocs.map((d) => ({
    id: d._id.toHexString(),
    label: d.title,
    sublabel: `/${d.type === "news" ? "news" : "guides"}/${d.slug}`,
    badge: d.type,
  }));

  empty.comparisons = comparisonDocs.map((d) => ({
    id: d._id.toHexString(),
    label: d.title,
    sublabel: `/compare/${d.slug}`,
  }));

  return empty;
}
