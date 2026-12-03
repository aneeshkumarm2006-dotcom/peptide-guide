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
import type { MessageKind, MessageStatus } from "@/lib/schemas/common";
import {
  computePagesDueForReview,
  type ReviewDueItem,
  type ReviewablePageInput,
} from "@/lib/admin/review-schedule";
import type { AdminSectionKey } from "@/lib/admin/sections";

export interface CollectionCountItem {
  key: AdminSectionKey;
  label: string;
  href: string;
  total: number;
  detail: string;
}

export interface AdminDraftItem {
  id: string;
  collection: AdminSectionKey;
  collectionLabel: string;
  title: string;
  slug: string;
  updatedAt: string;
  href: string;
}

export interface AdminMessageSummary {
  id: string;
  kind: MessageKind;
  name: string | null;
  email: string;
  subject: string | null;
  pageUrl: string | null;
  bodyPreview: string;
  status: MessageStatus;
  createdAt: string;
}

export interface AdminDashboardData {
  generatedAt: string;
  collectionCounts: CollectionCountItem[];
  totals: {
    documents: number;
    drafts: number;
    dueForReview: number;
    overdueReviews: number;
    neverReviewed: number;
    unreadMessages: number;
  };
  drafts: AdminDraftItem[];
  pagesDueForReview: ReviewDueItem[];
  newestMessages: AdminMessageSummary[];
}

function truncatePreview(text: string, maxLength = 120): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

export async function getAdminDashboardData(
  now = new Date(),
): Promise<AdminDashboardData> {
  await connectToDatabase();

  const [
    peptidePublished,
    peptideDraft,
    blendPublished,
    blendDraft,
    goalPublished,
    goalDraft,
    comparisonPublished,
    comparisonDraft,
    studyTotal,
    regulatoryPublished,
    regulatoryDraft,
    personPublished,
    personDraft,
    glossaryPublished,
    glossaryDraft,
    postPublished,
    postDraft,
    pagePublished,
    pageDraft,
    correctionPublished,
    correctionDraft,
    redirectTotal,
    messageTotal,
    messageNew,
    subscriberTotal,
    subscriberConfirmed,
    subscriberPending,
    // Draft rows
    draftPeptides,
    draftBlends,
    draftGoals,
    draftComparisons,
    draftRegulatory,
    draftPeople,
    draftGlossary,
    draftPosts,
    draftPages,
    draftCorrections,
    // Reviewable pages (published pages checked against 6-month cycle)
    reviewPeptides,
    reviewBlends,
    reviewGoals,
    reviewComparisons,
    reviewGlossary,
    reviewPosts,
    // Newest messages
    newestMessagesDocs,
  ] = await Promise.all([
    PeptideModel.countDocuments({ status: "published" }),
    PeptideModel.countDocuments({ status: "draft" }),
    BlendModel.countDocuments({ status: "published" }),
    BlendModel.countDocuments({ status: "draft" }),
    GoalModel.countDocuments({ status: "published" }),
    GoalModel.countDocuments({ status: "draft" }),
    ComparisonModel.countDocuments({ status: "published" }),
    ComparisonModel.countDocuments({ status: "draft" }),
    StudyModel.countDocuments(),
    RegulatoryEntryModel.countDocuments({ status: "published" }),
    RegulatoryEntryModel.countDocuments({ status: "draft" }),
    PersonModel.countDocuments({ status: "published" }),
    PersonModel.countDocuments({ status: "draft" }),
    GlossaryTermModel.countDocuments({ status: "published" }),
    GlossaryTermModel.countDocuments({ status: "draft" }),
    PostModel.countDocuments({ status: "published" }),
    PostModel.countDocuments({ status: "draft" }),
    SitePageModel.countDocuments({ status: "published" }),
    SitePageModel.countDocuments({ status: "draft" }),
    CorrectionModel.countDocuments({ status: "published" }),
    CorrectionModel.countDocuments({ status: "draft" }),
    RedirectModel.countDocuments(),
    MessageModel.countDocuments(),
    MessageModel.countDocuments({ status: "new" }),
    SubscriberModel.countDocuments(),
    SubscriberModel.countDocuments({ status: "confirmed" }),
    SubscriberModel.countDocuments({ status: "pending" }),

    PeptideModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, name: 1, slug: 1, updatedAt: 1 })
      .lean(),
    BlendModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, name: 1, slug: 1, updatedAt: 1 })
      .lean(),
    GoalModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, name: 1, slug: 1, updatedAt: 1 })
      .lean(),
    ComparisonModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, title: 1, slug: 1, updatedAt: 1 })
      .lean(),
    RegulatoryEntryModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, slug: 1, updatedAt: 1 })
      .lean(),
    PersonModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, name: 1, slug: 1, updatedAt: 1 })
      .lean(),
    GlossaryTermModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, term: 1, slug: 1, updatedAt: 1 })
      .lean(),
    PostModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, title: 1, slug: 1, type: 1, updatedAt: 1 })
      .lean(),
    SitePageModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, title: 1, slug: 1, updatedAt: 1 })
      .lean(),
    CorrectionModel.find({ status: "draft" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select({ _id: 1, page: 1, slug: 1, updatedAt: 1 })
      .lean(),

    PeptideModel.find({ status: "published" })
      .select({ _id: 1, name: 1, slug: 1, status: 1, lastReviewed: 1 })
      .lean(),
    BlendModel.find({ status: "published" })
      .select({ _id: 1, name: 1, slug: 1, status: 1, lastReviewed: 1 })
      .lean(),
    GoalModel.find({ status: "published" })
      .select({ _id: 1, name: 1, slug: 1, status: 1, lastReviewed: 1 })
      .lean(),
    ComparisonModel.find({ status: "published" })
      .select({ _id: 1, title: 1, slug: 1, status: 1, lastReviewed: 1 })
      .lean(),
    GlossaryTermModel.find({ status: "published" })
      .select({ _id: 1, term: 1, slug: 1, status: 1, lastReviewed: 1 })
      .lean(),
    PostModel.find({ status: "published" })
      .select({ _id: 1, title: 1, slug: 1, status: 1, lastReviewed: 1 })
      .lean(),

    MessageModel.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .select({
        _id: 1,
        kind: 1,
        name: 1,
        email: 1,
        subject: 1,
        pageUrl: 1,
        body: 1,
        status: 1,
        createdAt: 1,
      })
      .lean(),
  ]);

  const collectionCounts: CollectionCountItem[] = [
    {
      key: "peptides",
      label: "Peptides",
      href: "/admin/peptides",
      total: peptidePublished + peptideDraft,
      detail: `${peptidePublished} published · ${peptideDraft} draft`,
    },
    {
      key: "blends",
      label: "Blends",
      href: "/admin/blends",
      total: blendPublished + blendDraft,
      detail: `${blendPublished} published · ${blendDraft} draft`,
    },
    {
      key: "goals",
      label: "Goals",
      href: "/admin/goals",
      total: goalPublished + goalDraft,
      detail: `${goalPublished} published · ${goalDraft} draft`,
    },
    {
      key: "comparisons",
      label: "Comparisons",
      href: "/admin/comparisons",
      total: comparisonPublished + comparisonDraft,
      detail: `${comparisonPublished} published · ${comparisonDraft} draft`,
    },
    {
      key: "studies",
      label: "Studies",
      href: "/admin/studies",
      total: studyTotal,
      detail: "Cited records",
    },
    {
      key: "regulatory",
      label: "Legal Status",
      href: "/admin/regulatory",
      total: regulatoryPublished + regulatoryDraft,
      detail: `${regulatoryPublished} published · ${regulatoryDraft} draft`,
    },
    {
      key: "people",
      label: "People",
      href: "/admin/people",
      total: personPublished + personDraft,
      detail: `${personPublished} published · ${personDraft} draft`,
    },
    {
      key: "glossary",
      label: "Glossary",
      href: "/admin/glossary",
      total: glossaryPublished + glossaryDraft,
      detail: `${glossaryPublished} published · ${glossaryDraft} draft`,
    },
    {
      key: "posts",
      label: "Guides & News",
      href: "/admin/posts",
      total: postPublished + postDraft,
      detail: `${postPublished} published · ${postDraft} draft`,
    },
    {
      key: "pages",
      label: "Trust & Utility Pages",
      href: "/admin/pages",
      total: pagePublished + pageDraft,
      detail: `${pagePublished} published · ${pageDraft} draft`,
    },
    {
      key: "corrections",
      label: "Corrections",
      href: "/admin/corrections",
      total: correctionPublished + correctionDraft,
      detail: `${correctionPublished} published · ${correctionDraft} draft`,
    },
    {
      key: "redirects",
      label: "Redirects",
      href: "/admin/redirects",
      total: redirectTotal,
      detail: "Active proxy rules",
    },
    {
      key: "messages",
      label: "Messages",
      href: "/admin/messages",
      total: messageTotal,
      detail: `${messageNew} new`,
    },
    {
      key: "subscribers",
      label: "Subscribers",
      href: "/admin/subscribers",
      total: subscriberTotal,
      detail: `${subscriberConfirmed} confirmed · ${subscriberPending} pending`,
    },
  ];

  const drafts: AdminDraftItem[] = [
    ...draftPeptides.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "peptides" as const,
      collectionLabel: "Peptide",
      title: doc.name,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/peptides/${doc._id.toHexString()}`,
    })),
    ...draftBlends.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "blends" as const,
      collectionLabel: "Blend",
      title: doc.name,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/blends/${doc._id.toHexString()}`,
    })),
    ...draftGoals.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "goals" as const,
      collectionLabel: "Goal",
      title: doc.name,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/goals/${doc._id.toHexString()}`,
    })),
    ...draftComparisons.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "comparisons" as const,
      collectionLabel: "Comparison",
      title: doc.title,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/comparisons/${doc._id.toHexString()}`,
    })),
    ...draftRegulatory.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "regulatory" as const,
      collectionLabel: "Legal status",
      title: doc.slug,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/regulatory/${doc._id.toHexString()}`,
    })),
    ...draftPeople.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "people" as const,
      collectionLabel: "Person",
      title: doc.name,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/people/${doc._id.toHexString()}`,
    })),
    ...draftGlossary.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "glossary" as const,
      collectionLabel: "Glossary",
      title: doc.term,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/glossary/${doc._id.toHexString()}`,
    })),
    ...draftPosts.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "posts" as const,
      collectionLabel: doc.type === "news" ? "News" : "Guide",
      title: doc.title,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/posts/${doc._id.toHexString()}`,
    })),
    ...draftPages.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "pages" as const,
      collectionLabel: "Page",
      title: doc.title,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/pages/${doc._id.toHexString()}`,
    })),
    ...draftCorrections.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "corrections" as const,
      collectionLabel: "Correction",
      title: doc.page,
      slug: doc.slug,
      updatedAt: doc.updatedAt.toISOString(),
      href: `/admin/corrections/${doc._id.toHexString()}`,
    })),
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const reviewablePages: ReviewablePageInput[] = [
    ...reviewPeptides.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "peptides" as const,
      collectionLabel: "Peptide",
      title: doc.name,
      slug: doc.slug,
      status: doc.status,
      lastReviewed: doc.lastReviewed,
      href: `/admin/peptides/${doc._id.toHexString()}`,
    })),
    ...reviewBlends.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "blends" as const,
      collectionLabel: "Blend",
      title: doc.name,
      slug: doc.slug,
      status: doc.status,
      lastReviewed: doc.lastReviewed,
      href: `/admin/blends/${doc._id.toHexString()}`,
    })),
    ...reviewGoals.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "goals" as const,
      collectionLabel: "Goal",
      title: doc.name,
      slug: doc.slug,
      status: doc.status,
      lastReviewed: doc.lastReviewed,
      href: `/admin/goals/${doc._id.toHexString()}`,
    })),
    ...reviewComparisons.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "comparisons" as const,
      collectionLabel: "Comparison",
      title: doc.title,
      slug: doc.slug,
      status: doc.status,
      lastReviewed: doc.lastReviewed,
      href: `/admin/comparisons/${doc._id.toHexString()}`,
    })),
    ...reviewGlossary.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "glossary" as const,
      collectionLabel: "Glossary",
      title: doc.term,
      slug: doc.slug,
      status: doc.status,
      lastReviewed: doc.lastReviewed,
      href: `/admin/glossary/${doc._id.toHexString()}`,
    })),
    ...reviewPosts.map((doc) => ({
      id: doc._id.toHexString(),
      collection: "posts" as const,
      collectionLabel: "Post",
      title: doc.title,
      slug: doc.slug,
      status: doc.status,
      lastReviewed: doc.lastReviewed,
      href: `/admin/posts/${doc._id.toHexString()}`,
    })),
  ];

  const pagesDueForReview = computePagesDueForReview(reviewablePages, now);

  const newestMessages: AdminMessageSummary[] = newestMessagesDocs.map(
    (doc) => ({
      id: doc._id.toHexString(),
      kind: doc.kind,
      name: doc.name ?? null,
      email: doc.email,
      subject: doc.subject ?? null,
      pageUrl: doc.pageUrl ?? null,
      bodyPreview: truncatePreview(doc.body),
      status: doc.status,
      createdAt: doc.createdAt.toISOString(),
    }),
  );

  const totalDraftCount =
    peptideDraft +
    blendDraft +
    goalDraft +
    comparisonDraft +
    regulatoryDraft +
    personDraft +
    glossaryDraft +
    postDraft +
    pageDraft +
    correctionDraft;

  const totalDocuments = collectionCounts.reduce(
    (sum, item) => sum + item.total,
    0,
  );

  return {
    generatedAt: now.toISOString(),
    collectionCounts,
    totals: {
      documents: totalDocuments,
      drafts: totalDraftCount,
      dueForReview: pagesDueForReview.length,
      overdueReviews: pagesDueForReview.filter((p) => p.state === "overdue")
        .length,
      neverReviewed: pagesDueForReview.filter(
        (p) => p.state === "never-reviewed",
      ).length,
      unreadMessages: messageNew,
    },
    drafts,
    pagesDueForReview,
    newestMessages,
  };
}

export async function getSectionDocumentCount(
  key: AdminSectionKey,
): Promise<number> {
  await connectToDatabase();
  switch (key) {
    case "peptides":
      return PeptideModel.countDocuments();
    case "blends":
      return BlendModel.countDocuments();
    case "goals":
      return GoalModel.countDocuments();
    case "comparisons":
      return ComparisonModel.countDocuments();
    case "studies":
      return StudyModel.countDocuments();
    case "regulatory":
      return RegulatoryEntryModel.countDocuments();
    case "people":
      return PersonModel.countDocuments();
    case "glossary":
      return GlossaryTermModel.countDocuments();
    case "posts":
      return PostModel.countDocuments();
    case "pages":
      return SitePageModel.countDocuments();
    case "corrections":
      return CorrectionModel.countDocuments();
    case "redirects":
      return RedirectModel.countDocuments();
    case "messages":
      return MessageModel.countDocuments();
    case "subscribers":
      return SubscriberModel.countDocuments();
  }
}
