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
import {
  FaqArrayEditor,
  StringListEditor,
} from "@/components/admin/array-editors";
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
import { glossaryToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import type { AutoLinkEntry } from "@/lib/data/types";
import { glossaryTermSchema, type ContentStatus } from "@/lib/schemas/index";

interface GlossaryFormValues {
  term: string;
  slug: string;
  aka: string[];
  definition: string;
  metaDescription: string;
  body: string;
  workedExample: string;
  related: string[];
  faqs: Array<{ question: string; answer: string }>;
  author: string | null;
  reviewer: string | null;
  lastReviewed: string | null;
  status: ContentStatus;
  sample: boolean;
}

export interface GlossaryFormProps {
  id: string | null;
  initialData: Partial<GlossaryFormValues> & { updatedAt?: string };
  references: AdminReferenceBundle;
  autoLinks: readonly AutoLinkEntry[];
  initialNotice?: string | null;
}

export function GlossaryForm({
  id,
  initialData,
  references,
  autoLinks,
  initialNotice,
}: GlossaryFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isMarkingReviewed, setIsMarkingReviewed] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<GlossaryFormValues>({
    resolver: createZodFormResolver<GlossaryFormValues>(glossaryTermSchema),
    defaultValues: {
      term: initialData.term ?? "",
      slug: initialData.slug ?? "",
      aka: initialData.aka ?? [],
      definition: initialData.definition ?? "",
      metaDescription: initialData.metaDescription ?? "",
      body: initialData.body ?? "",
      workedExample: initialData.workedExample ?? "",
      related: initialData.related ?? [],
      faqs: initialData.faqs ?? [],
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
        glossaryToChecklistInput({
          term: watched.term,
          metaDescription: watched.metaDescription,
          definition: watched.definition,
          workedExample: watched.workedExample,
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
          section: "glossary",
          id,
          data: { ...values, status: targetStatus },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/glossary/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
        section: "glossary",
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
      const today = new Date().toISOString().slice(0, 10);
      form.setValue("lastReviewed", today);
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
          section: "glossary",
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
      const res = await deleteAdminDocumentAction({ section: "glossary", id });
      if (res.ok) {
        router.push("/admin/glossary");
      } else {
        setFeedback(res);
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/glossary"
          backLabel="Glossary"
          title={id ? `Edit glossary term` : "New glossary term"}
          subtitle="Plain-English definitions auto-linked on first mention across site content."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref={
                watched.slug ? `/glossary/${watched.slug}` : undefined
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
              <CardTitle>Core term details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="term"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Term</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. Lyophilised"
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
                          placeholder="lyophilised"
                          className="font-mono text-[13px]"
                          {...field}
                          onChange={(e) => {
                            setSlugTouched(true);
                            field.onChange(e);
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        Public URL: /glossary/{watched.slug || "..."}. Editing
                        an existing slug automatically creates a 301 redirect.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="definition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>One-sentence definition</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={2}
                        placeholder="Clear, plain-English definition shown at the top of the glossary page."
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
                        placeholder="Concise page description (required to publish)."
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {(watched.metaDescription ?? "").length} / 320 characters.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="aka"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Also known as (aliases)</FormLabel>
                    <StringListEditor
                      values={field.value}
                      onChange={field.onChange}
                      placeholder="Add alternate spelling or abbreviation..."
                      addLabel="Add alias"
                      itemLabel="Alias"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="workedExample"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Worked example (optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={2}
                        placeholder="Short numerical or practical example."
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
              <CardTitle>Expanded explanation (Markdown)</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Body</FormLabel>
                    <MarkdownEditor
                      id="glossary-body"
                      value={field.value}
                      onChange={field.onChange}
                      autoLinks={autoLinks}
                      currentEntity={
                        watched.slug
                          ? { type: "glossary", slug: watched.slug }
                          : undefined
                      }
                      ariaLabel="Glossary Markdown body"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Related terms &amp; attribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="related"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Related glossary terms</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.glossary}
                      excludeId={id ?? undefined}
                      placeholder="Search glossary terms..."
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
                        placeholder="Search authors..."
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
                        placeholder="Search reviewers..."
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
                      <FormLabel>Last reviewed date</FormLabel>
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
