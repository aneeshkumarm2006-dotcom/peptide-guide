"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Trash2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDisplayDate } from "@/lib/data/formatters";
import type { AdminMutationResult } from "@/app/(admin)/admin/content-actions";

export interface EditorFeedbackBannerProps {
  feedback: AdminMutationResult | null;
}

export function EditorFeedbackBanner({ feedback }: EditorFeedbackBannerProps) {
  if (!feedback) return null;

  if (feedback.ok) {
    return (
      <Alert variant="success" data-testid="editor-feedback-success">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <AlertTitle>Saved</AlertTitle>
            <AlertDescription>
              <span>{feedback.message}</span>
              {feedback.createdRedirects &&
              feedback.createdRedirects.length > 0 ? (
                <ul className="mt-1.5 list-disc pl-4 font-mono text-[12px]">
                  {feedback.createdRedirects.map((r) => (
                    <li key={r.from}>
                      301 {r.from} -&gt; {r.to}
                    </li>
                  ))}
                </ul>
              ) : null}
            </AlertDescription>
          </div>
        </div>
      </Alert>
    );
  }

  return (
    <Alert variant="destructive" data-testid="editor-feedback-error">
      <AlertTitle>{feedback.error}</AlertTitle>
      {feedback.checklistErrors && feedback.checklistErrors.length > 0 ? (
        <AlertDescription>
          <ul className="mt-1 list-disc pl-4 space-y-0.5">
            {feedback.checklistErrors.map((err) => (
              <li key={err.id}>
                <strong>{err.label}:</strong> {err.message}
              </li>
            ))}
          </ul>
        </AlertDescription>
      ) : feedback.fieldErrors && Object.keys(feedback.fieldErrors).length > 0 ? (
        <AlertDescription>
          <ul className="mt-1 list-disc pl-4 space-y-0.5">
            {Object.entries(feedback.fieldErrors).map(([field, message]) => (
              <li key={field}>
                <code className="font-mono text-[12px]">{field}</code>:{" "}
                {message}
              </li>
            ))}
          </ul>
        </AlertDescription>
      ) : null}
    </Alert>
  );
}

export interface EditorPageLayoutProps {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  feedback: AdminMutationResult | null;
  sidebar: ReactNode;
  children: ReactNode;
}

export function EditorPageLayout({
  backHref,
  backLabel,
  title,
  subtitle,
  feedback,
  sidebar,
  children,
}: EditorPageLayoutProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
        <div className="space-y-1">
          <Link
            href={backHref}
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-eyebrow hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to {backLabel}</span>
          </Link>
          <h1 className="font-sans text-[22px] font-semibold tracking-[-0.02em] text-ink">
            {title}
          </h1>
          {subtitle ? (
            <p className="text-[13.5px] text-eyebrow">{subtitle}</p>
          ) : null}
        </div>
      </div>

      <EditorFeedbackBanner feedback={feedback} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0 space-y-5">{children}</div>
        <aside className="min-w-0">{sidebar}</aside>
      </div>
    </div>
  );
}

export interface SimpleSavePanelProps {
  isNew: boolean;
  isSubmitting: boolean;
  updatedAt?: string | null;
  saveLabel?: string;
  onSave: () => void;
  onDelete?: () => void;
  note?: string;
}

export function SimpleSavePanel({
  isNew,
  isSubmitting,
  updatedAt,
  saveLabel = "Save record",
  onSave,
  onDelete,
  note,
}: SimpleSavePanelProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="lg:sticky lg:top-[68px]">
      <Card>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Actions</CardTitle>
            <CardDescription>
              {updatedAt
                ? `Last saved ${formatDisplayDate(updatedAt) ?? updatedAt}`
                : "New record"}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {note ? <p className="text-[12.5px] text-eyebrow">{note}</p> : null}

          <Button
            type="button"
            variant="primary"
            shape="rect"
            size="compact-wide"
            disabled={isSubmitting}
            onClick={onSave}
          >
            {isSubmitting ? "Saving..." : saveLabel}
          </Button>

          {!isNew && onDelete ? (
            <div className="border-t border-border-subtle pt-3">
              {!confirmDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  shape="rect"
                  size="compact-wide"
                  disabled={isSubmitting}
                  onClick={() => setConfirmDelete(true)}
                  className="text-destructive hover:bg-status-restricted-bg"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete record</span>
                </Button>
              ) : (
                <div className="space-y-2 rounded-md border border-status-restricted-border bg-status-restricted-bg/60 p-2.5">
                  <p className="text-[12.5px] font-medium text-status-restricted-fg">
                    Permanently delete this record?
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      shape="compact"
                      size="compact"
                      disabled={isSubmitting}
                      onClick={onDelete}
                      className="flex-1"
                    >
                      Confirm delete
                    </Button>
                    <Button
                      type="button"
                      variant="light"
                      shape="compact"
                      size="compact"
                      disabled={isSubmitting}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
