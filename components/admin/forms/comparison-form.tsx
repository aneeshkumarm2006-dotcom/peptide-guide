"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import {
  deleteAdminDocumentAction,
  markReviewedTodayAction,
  saveAdminDocumentAction,
  setPublishStatusAction,
  type AdminMutationResult,
} from "@/app/(admin)/admin/content-actions";
import { FaqArrayEditor } from "@/components/admin/array-editors";
import { EditorPageLayout } from "@/components/admin/editor-shell";
import { createZodFormResolver } from "@/components/admin/form-helpers";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { PublishPanel } from "@/components/admin/publish-panel";
import {
  MultiReferencePicker,
  SingleReferencePicker,
} from "@/components/admin/reference-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { comparisonToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import { canonicalComparisonSlug } from "@/lib/compare/comparison-helpers";
import type { AutoLinkEntry } from "@/lib/data/types";
import {
  COMPARISON_MIN_WORDS,
  comparisonSchema,
  type ContentStatus,
} from "@/lib/schemas/index";

interface ComparisonFormValues {
  title: string;
  slug: string;
  peptideA: string;
  peptideB: string;
  metaDescription: string;
  verdictSummary: string;
  body: string;
  faqs: Array<{ question: string; answer: string }>;
  relatedComparisons: string[];
  author: string | null;
  reviewer: string | null;
  lastReviewed: string | null;
  status: ContentStatus;
  sample: boolean;
}

export interface ComparisonFormProps {
  id: string | null;
  initialData: Partial<ComparisonFormValues> & { updatedAt?: string };
  references: AdminReferenceBundle;
  autoLinks: readonly AutoLinkEntry[];
  initialNotice?: string | null;
}

export function ComparisonForm({
  id,
  initialData,
  references,
  autoLinks,
  initialNotice,
}: ComparisonFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isMarkingReviewed, setIsMarkingReviewed] = useState(false);
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<ComparisonFormValues>({
    resolver: createZodFormResolver<ComparisonFormValues>(comparisonSchema),
    defaultValues: {
      title: initialData.title ?? "",
      slug: initialData.slug ?? "",
      peptideA: initialData.peptideA ?? "",
      peptideB: initialData.peptideB ?? "",
      metaDescription: initialData.metaDescription ?? "",
      verdictSummary: initialData.verdictSummary ?? "",
      body: initialData.body ?? "",
      faqs: initialData.faqs ?? [],
      relatedComparisons: initialData.relatedComparisons ?? [],
      author: initialData.author ?? null,
      reviewer: initialData.reviewer ?? null,
      lastReviewed: initialData.lastReviewed ?? null,
      status: initialData.status ?? "draft",
      sample: initialData.sample ?? false,
    },
  });

  const watched = useWatch({ control: form.control });

  const checklist = useMemo(
    () =>
      runPrePublishChecklist(
        comparisonToChecklistInput({
          title: watched.title,
          metaDescription: watched.metaDescription,
          verdictSummary: watched.verdictSummary,
          body: watched.body,
          faqs: (watched.faqs ?? []).map((f) => ({
            question: f.question ?? "",
            answer: f.answer ?? "",
          })),
          reviewer: watched.reviewer ?? null,
          lastReviewed: watched.lastReviewed
            ? new Date(watched.lastReviewed)
            : null,
        }),
      ),
    [watched],
  );

  const suggestPairSlugAndTitle = () => {
    const a = references.peptides.find((p) => p.id === watched.peptideA);
    const b = references.peptides.find((p) => p.id === watched.peptideB);
    if (!a || !b) return;
    const slugA = a.sublabel?.replace(/^\//, "") ?? "";
    const slugB = b.sublabel?.replace(/^\//, "") ?? "";
    if (slugA && slugB) {
      form.setValue("slug", canonicalComparisonSlug(slugA, slugB));
    }
    if (!form.getValues("title").trim()) {
      const [first, second] =
        slugA && slugB && slugA > slugB ? [b, a] : [a, b];
      form.setValue("title", `${first.label} vs ${second.label}`);
    }
  };

  const submitWithStatus = (targetStatus: ContentStatus) => {
    form.setValue("status", targetStatus);
    void form.handleSubmit((values) => {
      setFeedback(null);
      startTransition(async () => {
        const res = await saveAdminDocumentAction({
          section: "comparisons",
          id,
          data: { ...values, status: targetStatus },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/comparisons/${res.id}?notice=${encodeURIComponent(res.message)}`,
            );
          } else {
            router.refresh();
          }
        }
      });
    })();
  };

  const handleUnpublish = () => {
    if (!id) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await setPublishStatusAction({
        section: "comparisons",
        id,
        nextStatus: "draft",
      });
      setFeedback(res);
      if (res.ok) {
        form.setValue("status", "draft");
        router.refresh();
      }
    });
  };

  const handleMarkReviewedToday = () => {
    const reviewerId = form.getValues("reviewer");
    if (!reviewerId) return;
    if (!id) {
      form.setValue("lastReviewed", new Date().toISOString().slice(0, 10));
      setFeedback({
        ok: true,
        id: "",
        message: "Review date set to today. Save the record to persist.",
      });
      return;
    }

    setIsMarkingReviewed(true);
    setFeedback(null);
    startTransition(async () => {
      try {
        const res = await markReviewedTodayAction({
          section: "comparisons",
          id,
          reviewerId,
        });
        setFeedback(res);
        if (res.ok && res.lastReviewed) {
          form.setValue("lastReviewed", res.lastReviewed);
          router.refresh();
        }
      } finally {
        setIsMarkingReviewed(false);
      }
    });
  };

  const handleDelete = () => {
    if (!id) return;
    startTransition(async () => {
      const res = await deleteAdminDocumentAction({
        section: "comparisons",
        id,
      });
      if (res.ok) router.push("/admin/comparisons");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/comparisons"
          backLabel="Comparisons"
          title={id ? "Edit comparison" : "New comparison"}
          subtitle="Side-by-side X vs Y page. Requires at least 600 words before publishing."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref={
                watched.slug ? `/compare/${watched.slug}` : undefined
              }
              updatedAt={initialData.updatedAt}
              reviewable={{
                reviewerId: watched.reviewer ?? null,
                lastReviewed: watched.lastReviewed ?? null,
                isMarkingReviewed,
                onMarkReviewedToday: handleMarkReviewedToday,
              }}
              onSaveDraft={() => submitWithStatus("draft")}
              onPublish={() => submitWithStatus("published")}
              onUnpublish={id ? handleUnpublish : undefined}
              onDelete={id ? handleDelete : undefined}
            />
          }
        >
          <Card>
            <CardHeader>
              <CardTitle>Peptides compared</CardTitle>
              <Button
                type="button"
                variant="light"
                shape="compact"
                size="compact"
                disabled={!watched.peptideA || !watched.peptideB}
                onClick={suggestPairSlugAndTitle}
              >
                Fill slug from pair
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="peptideA"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Peptide A</FormLabel>
                      <SingleReferencePicker
                        value={field.value || null}
                        onChange={(val) => field.onChange(val ?? "")}
                        options={references.peptides}
                        allowClear={false}
                        placeholder="Search first peptide..."
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="peptideB"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Peptide B</FormLabel>
                      <SingleReferencePicker
                        value={field.value || null}
                        onChange={(val) => field.onChange(val ?? "")}
                        options={references.peptides}
                        excludeId={watched.peptideA || undefined}
                        allowClear={false}
                        placeholder="Search second peptide..."
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Title</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. Semaglutide vs Tirzepatide"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Slug (a-vs-b)</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="semaglutide-vs-tirzepatide"
                          className="font-mono text-[13px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="verdictSummary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Direct-answer summary</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={3}
                        placeholder="Lead with the practical difference in the first two sentences."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="metaDescription"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Meta description</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={2}
                        maxLength={320}
                        placeholder="Required before publishing."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Comparison body (Markdown)</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Body</FormLabel>
                    <MarkdownEditor
                      id="comparison-body"
                      value={field.value}
                      onChange={field.onChange}
                      autoLinks={autoLinks}
                      minWords={COMPARISON_MIN_WORDS}
                      ariaLabel="Comparison Markdown body"
                    />
                    <FormDescription>
                      Combined verdict + body must reach {COMPARISON_MIN_WORDS}{" "}
                      words to publish.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Related comparisons &amp; review</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="relatedComparisons"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Related comparisons</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.comparisons}
                      excludeId={id ?? undefined}
                      placeholder="Search comparisons..."
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="author"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Author</FormLabel>
                      <SingleReferencePicker
                        value={field.value}
                        onChange={field.onChange}
                        options={references.authors}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="reviewer"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Medical reviewer</FormLabel>
                      <SingleReferencePicker
                        value={field.value}
                        onChange={field.onChange}
                        options={references.reviewers}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastReviewed"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last reviewed</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          type="date"
                          value={field.value ?? ""}
                          onChange={(e) =>
                            field.onChange(e.target.value || null)
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>FAQs</CardTitle>
            </CardHeader>
            <CardContent>
              <FaqArrayEditor
                control={form.control}
                register={form.register}
                name="faqs"
              />
            </CardContent>
          </Card>
        </EditorPageLayout>
      </form>
    </Form>
  );
}
