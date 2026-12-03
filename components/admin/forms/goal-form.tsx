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
import {
  createZodFormResolver,
  slugifyTitle,
} from "@/components/admin/form-helpers";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { PublishPanel } from "@/components/admin/publish-panel";
import {
  MultiReferencePicker,
  SingleReferencePicker,
} from "@/components/admin/reference-picker";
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
import { goalToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import type { AutoLinkEntry } from "@/lib/data/types";
import { goalSchema, type ContentStatus } from "@/lib/schemas/index";

interface GoalFormValues {
  name: string;
  slug: string;
  intro: string;
  metaDescription: string;
  body: string;
  peptides: string[];
  relatedGoals: string[];
  faqs: Array<{ question: string; answer: string }>;
  displayOrder: number;
  author: string | null;
  reviewer: string | null;
  lastReviewed: string | null;
  status: ContentStatus;
  sample: boolean;
}

export interface GoalFormProps {
  id: string | null;
  initialData: Partial<GoalFormValues> & { updatedAt?: string };
  references: AdminReferenceBundle;
  autoLinks: readonly AutoLinkEntry[];
  initialNotice?: string | null;
}

export function GoalForm({
  id,
  initialData,
  references,
  autoLinks,
  initialNotice,
}: GoalFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isMarkingReviewed, setIsMarkingReviewed] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<GoalFormValues>({
    resolver: createZodFormResolver<GoalFormValues>(goalSchema),
    defaultValues: {
      name: initialData.name ?? "",
      slug: initialData.slug ?? "",
      intro: initialData.intro ?? "",
      metaDescription: initialData.metaDescription ?? "",
      body: initialData.body ?? "",
      peptides: initialData.peptides ?? [],
      relatedGoals: initialData.relatedGoals ?? [],
      faqs: initialData.faqs ?? [],
      displayOrder: initialData.displayOrder ?? 0,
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
        goalToChecklistInput({
          name: watched.name,
          metaDescription: watched.metaDescription,
          intro: watched.intro,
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

  const submitWithStatus = (targetStatus: ContentStatus) => {
    form.setValue("status", targetStatus);
    void form.handleSubmit((values) => {
      setFeedback(null);
      startTransition(async () => {
        const res = await saveAdminDocumentAction({
          section: "goals",
          id,
          data: {
            ...values,
            displayOrder: Number(values.displayOrder) || 0,
            status: targetStatus,
          },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/goals/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
        section: "goals",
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
          section: "goals",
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
      const res = await deleteAdminDocumentAction({ section: "goals", id });
      if (res.ok) router.push("/admin/goals");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/goals"
          backLabel="Goals"
          title={id ? "Edit goal hub" : "New goal hub"}
          subtitle="Goal hub listing relevant peptides with approved medicines first."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref={watched.slug ? `/categories/${watched.slug}` : undefined}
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
              <CardTitle>Goal details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Name</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. Weight loss"
                          {...field}
                          onChange={(e) => {
                            field.onChange(e);
                            if (!slugTouched) {
                              form.setValue("slug", slugifyTitle(e.target.value));
                            }
                          }}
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
                      <FormLabel required>Slug</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          className="font-mono text-[13px]"
                          {...field}
                          onChange={(e) => {
                            setSlugTouched(true);
                            field.onChange(e);
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="displayOrder"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Display order</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          type="number"
                          min={0}
                          value={field.value}
                          onChange={(e) =>
                            field.onChange(
                              Number.parseInt(e.target.value, 10) || 0,
                            )
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="intro"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Intro</FormLabel>
                    <FormControl>
                      <Textarea rows={3} {...field} />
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
                      <Textarea rows={2} maxLength={320} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Peptides in this goal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="peptides"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ordered peptides</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.peptides}
                      placeholder="Search peptides to include..."
                      showApprovedFirstSort
                    />
                    <FormDescription>
                      PRD §9 rule: approved medicines are ordered before
                      compoundable, research-only, and restricted compounds.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="relatedGoals"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Related goals</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.goals}
                      excludeId={id ?? undefined}
                      placeholder="Search related goals..."
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Editorial body (Markdown)</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Body</FormLabel>
                    <MarkdownEditor
                      id="goal-body"
                      value={field.value}
                      onChange={field.onChange}
                      autoLinks={autoLinks}
                      ariaLabel="Goal Markdown body"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Attribution &amp; FAQs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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
