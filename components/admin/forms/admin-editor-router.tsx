"use client";

import { BlendForm } from "@/components/admin/forms/blend-form";
import { ComparisonForm } from "@/components/admin/forms/comparison-form";
import { GlossaryForm } from "@/components/admin/forms/glossary-form";
import { GoalForm } from "@/components/admin/forms/goal-form";
import {
  CorrectionForm,
  MessageForm,
  RedirectForm,
  SubscriberForm,
} from "@/components/admin/forms/operations-forms";
import { PageForm } from "@/components/admin/forms/page-form";
import { PeptideForm } from "@/components/admin/forms/peptide-form";
import { PersonForm } from "@/components/admin/forms/person-form";
import { PostForm } from "@/components/admin/forms/post-form";
import { RegulatoryForm } from "@/components/admin/forms/regulatory-form";
import { StudyForm } from "@/components/admin/forms/study-form";
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import type { AdminSectionKey } from "@/lib/admin/sections";
import type { AdminUploadConfig } from "@/lib/admin/upload-config";
import type { AutoLinkEntry } from "@/lib/data/types";

export interface AdminEditorRouterProps {
  section: AdminSectionKey;
  id: string | null;
  initialData: Record<string, unknown>;
  references: AdminReferenceBundle;
  autoLinks: readonly AutoLinkEntry[];
  uploadConfig: AdminUploadConfig;
  initialNotice?: string | null;
}

export function AdminEditorRouter({
  section,
  id,
  initialData,
  references,
  autoLinks,
  uploadConfig,
  initialNotice,
}: AdminEditorRouterProps) {
  switch (section) {
    case "peptides":
      return (
        <PeptideForm
          id={id}
          initialData={initialData}
          references={references}
          autoLinks={autoLinks}
          initialNotice={initialNotice}
        />
      );
    case "blends":
      return (
        <BlendForm
          id={id}
          initialData={initialData}
          references={references}
          autoLinks={autoLinks}
          initialNotice={initialNotice}
        />
      );
    case "goals":
      return (
        <GoalForm
          id={id}
          initialData={initialData}
          references={references}
          autoLinks={autoLinks}
          initialNotice={initialNotice}
        />
      );
    case "comparisons":
      return (
        <ComparisonForm
          id={id}
          initialData={initialData}
          references={references}
          autoLinks={autoLinks}
          initialNotice={initialNotice}
        />
      );
    case "glossary":
      return (
        <GlossaryForm
          id={id}
          initialData={initialData}
          references={references}
          autoLinks={autoLinks}
          initialNotice={initialNotice}
        />
      );
    case "posts":
      return (
        <PostForm
          id={id}
          initialData={initialData}
          references={references}
          autoLinks={autoLinks}
          uploadConfig={uploadConfig}
          initialNotice={initialNotice}
        />
      );
    case "pages":
      return (
        <PageForm
          id={id}
          initialData={initialData}
          autoLinks={autoLinks}
          initialNotice={initialNotice}
        />
      );
    case "studies":
      return (
        <StudyForm
          id={id}
          initialData={initialData}
          references={references}
          initialNotice={initialNotice}
        />
      );
    case "regulatory":
      return (
        <RegulatoryForm
          id={id}
          initialData={initialData}
          references={references}
          initialNotice={initialNotice}
        />
      );
    case "people":
      return (
        <PersonForm
          id={id}
          initialData={initialData}
          uploadConfig={uploadConfig}
          initialNotice={initialNotice}
        />
      );
    case "corrections":
      return (
        <CorrectionForm
          id={id}
          initialData={initialData}
          initialNotice={initialNotice}
        />
      );
    case "redirects":
      return (
        <RedirectForm
          id={id}
          initialData={initialData}
          initialNotice={initialNotice}
        />
      );
    case "messages":
      return (
        <MessageForm
          id={id}
          initialData={initialData}
          initialNotice={initialNotice}
        />
      );
    case "subscribers":
      return (
        <SubscriberForm
          id={id}
          initialData={initialData}
          initialNotice={initialNotice}
        />
      );
  }
}
