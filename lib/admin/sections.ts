export type AdminSectionKey =
  | "peptides"
  | "blends"
  | "goals"
  | "comparisons"
  | "studies"
  | "regulatory"
  | "people"
  | "glossary"
  | "posts"
  | "pages"
  | "corrections"
  | "redirects"
  | "messages"
  | "subscribers";

export type AdminNavGroup = "content" | "evidence" | "operations";

export interface AdminSectionMeta {
  key: AdminSectionKey;
  label: string;
  singular: string;
  href: string;
  group: AdminNavGroup;
  description: string;
}

export const ADMIN_SECTIONS: readonly AdminSectionMeta[] = [
  {
    key: "peptides",
    label: "Peptides",
    singular: "Peptide",
    href: "/admin/peptides",
    group: "content",
    description: "Peptide profiles, dosing tables, FAQs, and citations.",
  },
  {
    key: "blends",
    label: "Blends",
    singular: "Blend",
    href: "/admin/blends",
    group: "content",
    description: "Multi-peptide blends and vial component definitions.",
  },
  {
    key: "goals",
    label: "Goals",
    singular: "Goal",
    href: "/admin/goals",
    group: "content",
    description: "Goal hubs with approved-first peptide ordering.",
  },
  {
    key: "comparisons",
    label: "Comparisons",
    singular: "Comparison",
    href: "/admin/comparisons",
    group: "content",
    description: "Side-by-side X vs Y comparison pages (600-word minimum).",
  },
  {
    key: "glossary",
    label: "Glossary",
    singular: "Glossary term",
    href: "/admin/glossary",
    group: "content",
    description: "Plain-English peptide and lab terminology.",
  },
  {
    key: "posts",
    label: "Guides & News",
    singular: "Post",
    href: "/admin/posts",
    group: "content",
    description: "Editorial guides and regulatory or research news posts.",
  },
  {
    key: "pages",
    label: "Trust & Utility Pages",
    singular: "Page",
    href: "/admin/pages",
    group: "content",
    description:
      "About, methodology, editorial policy, medical disclaimer, privacy, terms, and FAQ copy.",
  },
  {
    key: "studies",
    label: "Studies",
    singular: "Study",
    href: "/admin/studies",
    group: "evidence",
    description: "Verified PubMed and Crossref study citations.",
  },
  {
    key: "regulatory",
    label: "Legal Status",
    singular: "Regulatory entry",
    href: "/admin/regulatory",
    group: "evidence",
    description: "Legal status records and regulatory change log.",
  },
  {
    key: "people",
    label: "People",
    singular: "Person",
    href: "/admin/people",
    group: "evidence",
    description: "Authors and medical reviewers with licence details.",
  },
  {
    key: "corrections",
    label: "Corrections",
    singular: "Correction",
    href: "/admin/corrections",
    group: "evidence",
    description: "Public correction log entries.",
  },
  {
    key: "redirects",
    label: "Redirects",
    singular: "Redirect",
    href: "/admin/redirects",
    group: "operations",
    description: "Cached 301/302 URL redirects served by proxy.ts.",
  },
  {
    key: "messages",
    label: "Messages",
    singular: "Message",
    href: "/admin/messages",
    group: "operations",
    description: "Contact submissions and error reports (180-day TTL).",
  },
  {
    key: "subscribers",
    label: "Subscribers",
    singular: "Subscriber",
    href: "/admin/subscribers",
    group: "operations",
    description: "Monthly newsletter subscribers and CSV export.",
  },
] as const;

export const ADMIN_NAV_GROUPS: ReadonlyArray<{
  key: AdminNavGroup;
  label: string;
}> = [
  { key: "content", label: "Content" },
  { key: "evidence", label: "Evidence & Law" },
  { key: "operations", label: "Operations" },
] as const;

export function getAdminSectionByKey(
  key: string,
): AdminSectionMeta | undefined {
  return ADMIN_SECTIONS.find((section) => section.key === key);
}
