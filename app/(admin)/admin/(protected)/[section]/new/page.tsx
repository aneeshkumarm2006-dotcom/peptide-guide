import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AdminEditorRouter } from "@/components/admin/forms/admin-editor-router";
import { requireAdminPage } from "@/lib/admin/auth";
import { getReferenceOptionsForSection } from "@/lib/admin/queries";
import { getAdminSectionByKey } from "@/lib/admin/sections";
import { getAdminUploadConfig } from "@/lib/admin/upload-config";
import { getAutoLinkCatalog } from "@/lib/data/autolink";

export const instant = false;

interface AdminNewPageProps {
  params: Promise<{ section: string }>;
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
}: AdminNewPageProps): Promise<Metadata> {
  const { section } = await params;
  const meta = getAdminSectionByKey(section);
  return {
    title: meta ? `New ${meta.singular}` : "Not found",
    robots: { index: false, follow: false },
  };
}

export default async function AdminNewRecordPage({
  params,
}: AdminNewPageProps) {
  await connection();
  await requireAdminPage();

  const { section } = await params;
  const meta = getAdminSectionByKey(section);
  if (!meta) {
    notFound();
  }

  const [references, autoLinks] = await Promise.all([
    getReferenceOptionsForSection(meta.key),
    MARKDOWN_SECTIONS.has(meta.key)
      ? getAutoLinkCatalog()
      : Promise.resolve([]),
  ]);

  const uploadConfig = getAdminUploadConfig();

  return (
    <AdminEditorRouter
      section={meta.key}
      id={null}
      initialData={{}}
      references={references}
      autoLinks={autoLinks}
      uploadConfig={uploadConfig}
    />
  );
}
