"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { PrePublishChecklistResult } from "@/lib/admin/pre-publish";
import { formatDisplayDate } from "@/lib/data/formatters";
import type { ContentStatus } from "@/lib/schemas/common";

export interface PublishPanelProps {
  status: ContentStatus;
  isNew: boolean;
  isSubmitting: boolean;
  checklist: PrePublishChecklistResult;
  publicHref?: string | null;
  updatedAt?: string | null;
  /** Shown on the 6 reviewable health collections. */
  reviewable?: {
    reviewerId: string | null;
    lastReviewed: string | null;
    isMarkingReviewed: boolean;
    onMarkReviewedToday: () => void;
  };
  onSaveDraft: () => void;
  onPublish: () => void;
  onUnpublish?: () => void;
  onDelete?: () => void;
}

/**
 * Sticky editorial publishing sidebar:
 * - Draft / Publish / Unpublish controls
 * - Live pre-publish checklist (blockers prevent publish; D2 reviewer warning does not)
 * - "Mark reviewed today" button (disabled with accessible tooltip when no reviewer is linked)
 * - Two-step delete confirmation
 */
export function PublishPanel({
  status,
  isNew,
  isSubmitting,
  checklist,
  publicHref,
  updatedAt,
  reviewable,
  onSaveDraft,
  onPublish,
  onUnpublish,
  onDelete,
}: PublishPanelProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isPublished = status === "published";
  const hasReviewer = Boolean(reviewable?.reviewerId?.trim());

  return (
    <div className="space-y-4 lg:sticky lg:top-[68px]">
      <Card>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Publishing</CardTitle>
            <CardDescription>
              {updatedAt
                ? `Last saved ${formatDisplayDate(updatedAt) ?? updatedAt}`
                : "Unsaved draft"}
            </CardDescription>
          </div>
          <Badge
            variant={isPublished ? "approved" : "neutral"}
            data-testid="editor-status-badge"
          >
            {isPublished ? "Published" : "Draft"}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-3">
          {isPublished && publicHref ? (
            <Link
              href={publicHref}
              prefetch={false}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="view-live-link"
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-paper-2 px-3 py-2 text-[13px] font-medium text-primary hover:border-primary/40 hover:text-primary-hover"
            >
              <span className="truncate">{publicHref}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          ) : null}

          <div className="flex flex-col gap-2">
            {!isPublished ? (
              <>
                <Button
                  type="button"
                  variant="light"
                  shape="rect"
                  size="compact-wide"
                  disabled={isSubmitting}
                  onClick={onSaveDraft}
                >
                  {isSubmitting ? "Saving..." : "Save draft"}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  shape="rect"
                  size="compact-wide"
                  disabled={isSubmitting || !checklist.canPublish}
                  onClick={onPublish}
                >
                  {isSubmitting ? "Publishing..." : "Publish"}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="primary"
                  shape="rect"
                  size="compact-wide"
                  disabled={isSubmitting || !checklist.canPublish}
                  onClick={onPublish}
                >
                  {isSubmitting ? "Saving..." : "Save published changes"}
                </Button>
                {onUnpublish ? (
                  <Button
                    type="button"
                    variant="light"
                    shape="rect"
                    size="compact-wide"
                    disabled={isSubmitting}
                    onClick={onUnpublish}
                  >
                    Unpublish
                  </Button>
                ) : null}
              </>
            )}
          </div>

          {/* Mark reviewed today (D2: disabled with tooltip when no reviewer linked) */}
          {reviewable ? (
            <div className="border-t border-border-subtle pt-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="text-eyebrow">Last reviewed</span>
                <span
                  className="font-mono text-[12px] text-ink"
                  data-testid="last-reviewed-display"
                >
                  {reviewable.lastReviewed
                    ? (formatDisplayDate(reviewable.lastReviewed) ??
                      reviewable.lastReviewed)
                    : "Never reviewed"}
                </span>
              </div>

              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span
                      tabIndex={hasReviewer ? undefined : 0}
                      className="block w-full"
                    >
                      <Button
                        type="button"
                        variant="light"
                        shape="rect"
                        size="compact-wide"
                        disabled={
                          !hasReviewer ||
                          isSubmitting ||
                          reviewable.isMarkingReviewed
                        }
                        onClick={reviewable.onMarkReviewedToday}
                        className="w-full"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {reviewable.isMarkingReviewed
                            ? "Updating..."
                            : "Mark reviewed today"}
                        </span>
                      </Button>
                    </span>
                  </TooltipTrigger>
                  {!hasReviewer ? (
                    <TooltipContent>
                      Link a medical reviewer before marking this page reviewed
                      (Decision D2).
                    </TooltipContent>
                  ) : null}
                </Tooltip>
              </TooltipProvider>
            </div>
          ) : null}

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

      {/* Pre-publish checklist */}
      <Card data-testid="pre-publish-checklist">
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Pre-publish checklist</CardTitle>
            <CardDescription>
              {checklist.canPublish
                ? checklist.warnings.length > 0
                  ? `Ready to publish (${checklist.warnings.length} warning${checklist.warnings.length === 1 ? "" : "s"})`
                  : "All checks passed."
                : `${checklist.blockers.length} blocker${checklist.blockers.length === 1 ? "" : "s"} must be fixed to publish.`}
            </CardDescription>
          </div>
          <Badge
            variant={
              !checklist.canPublish
                ? "destructive"
                : checklist.warnings.length > 0
                  ? "warning"
                  : "approved"
            }
          >
            {!checklist.canPublish
              ? "Blocked"
              : checklist.warnings.length > 0
                ? "Warning"
                : "Ready"}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-2.5">
          <ul className="space-y-2">
            {checklist.checks.map((item) => (
              <li
                key={item.id}
                data-check-id={item.id}
                data-check-status={item.status}
                className="flex items-start gap-2 text-[12.5px] leading-snug"
              >
                {item.status === "pass" ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-status-approved-fg"
                    aria-hidden="true"
                  />
                ) : item.status === "warning" ? (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-status-research-fg"
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <p className="font-medium text-ink">{item.label}</p>
                  <p className="text-eyebrow break-words">{item.message}</p>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
