import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AdminEditorRouter } from "@/components/admin/forms/admin-editor-router";
import { requireAdminPage } from "@/lib/admin/auth";
import {
  getAdminDocumentById,
  getReferenceOptionsForSection,
} from "@/lib/admin/queries";
import { getAdminSectionByKey } from "@/lib/admin/sections";
import { getAdminUploadConfig } from "@/lib/admin/upload-config";
import { getAutoLinkCatalog } from "@/lib/data/autolink";

export const instant = false;

interface AdminEditPageProps {
  params: Promise<{ section: string; id: string }>;
  searchParams: Promise<{ notice?: string }>;
}

const MARKDOWN_SECTIONS = new Set([
  "peptides",
  "blends",
  "goals",
  "comparisons",
  "glossary",
  "posts",
]);

export async function generateMetadata({
  params,
}: AdminEditPageProps): Promise<Metadata> {
  const { section } = await params;
  const meta = getAdminSectionByKey(section);
  return {
    title: meta ? `Edit ${meta.singular}` : "Not found",
    robots: { index: false, follow: false },
  };
}

export default async function AdminEditRecordPage({
  params,
  searchParams,
}: AdminEditPageProps) {
  await connection();
  await requireAdminPage();

  const { section, id } = await params;
  const { notice } = await searchParams;
  const meta = getAdminSectionByKey(section);
  if (!meta) {
    notFound();
  }

  const [doc, references, autoLinks] = await Promise.all([
    getAdminDocumentById(meta.key, id),
    getReferenceOptionsForSection(meta.key),
    MARKDOWN_SECTIONS.has(meta.key)
      ? getAutoLinkCatalog()
      : Promise.resolve([]),
  ]);

  if (!doc) {
    notFound();
  }

  const uploadConfig = getAdminUploadConfig();

  return (
    <AdminEditorRouter
      section={meta.key}
      id={id}
      initialData={doc}
      references={references}
      autoLinks={autoLinks}
      uploadConfig={uploadConfig}
      initialNotice={notice ?? null}
    />
  );
}
