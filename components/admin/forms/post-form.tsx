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
import { ImageUploadField } from "@/components/admin/image-upload-field";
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
import { postToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import type { AdminUploadConfig } from "@/lib/admin/upload-config";
import type { AutoLinkEntry } from "@/lib/data/types";
import {
  postSchema,
  type ContentStatus,
  type ImageAsset,
  type PostType,
} from "@/lib/schemas/index";

interface PostFormValues {
  title: string;
  slug: string;
  type: PostType;
  dek: string;
  metaDescription: string;
  keyTakeaways: string[];
  body: string;
  coverImage: ImageAsset | null;
  author: string | null;
  reviewer: string | null;
  relatedPeptides: string[];
  relatedPosts: string[];
  studies: string[];
  publishedAt: string | null;
  lastReviewed: string | null;
  faqs: Array<{ question: string; answer: string }>;
  status: ContentStatus;
  sample: boolean;
}

export interface PostFormProps {
  id: string | null;
  initialData: Partial<PostFormValues> & { updatedAt?: string };
  references: AdminReferenceBundle;
  autoLinks: readonly AutoLinkEntry[];
  uploadConfig: AdminUploadConfig;
  initialNotice?: string | null;
}

export function PostForm({
  id,
  initialData,
  references,
  autoLinks,
  uploadConfig,
  initialNotice,
}: PostFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isMarkingReviewed, setIsMarkingReviewed] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<PostFormValues>({
    resolver: createZodFormResolver<PostFormValues>(postSchema),
    defaultValues: {
      title: initialData.title ?? "",
      slug: initialData.slug ?? "",
      type: initialData.type ?? "guide",
      dek: initialData.dek ?? "",
      metaDescription: initialData.metaDescription ?? "",
      keyTakeaways: initialData.keyTakeaways ?? [],
      body: initialData.body ?? "",
      coverImage: initialData.coverImage ?? null,
      author: initialData.author ?? null,
      reviewer: initialData.reviewer ?? null,
      relatedPeptides: initialData.relatedPeptides ?? [],
      relatedPosts: initialData.relatedPosts ?? [],
      studies: initialData.studies ?? [],
      publishedAt: initialData.publishedAt ?? null,
      lastReviewed: initialData.lastReviewed ?? null,
      faqs: initialData.faqs ?? [],
      status: initialData.status ?? "draft",
      sample: initialData.sample ?? false,
    },
  });

  const watched = useWatch({ control: form.control });

  const checklist = useMemo(
    () =>
      runPrePublishChecklist(
        postToChecklistInput({
          title: watched.title,
          metaDescription: watched.metaDescription,
          dek: watched.dek,
          keyTakeaways: (watched.keyTakeaways ?? []).filter(
            (item): item is string => typeof item === "string",
          ),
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
          section: "posts",
          id,
          data: { ...values, status: targetStatus },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/posts/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
        section: "posts",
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
          section: "posts",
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
      const res = await deleteAdminDocumentAction({ section: "posts", id });
      if (res.ok) router.push("/admin/posts");
      else setFeedback(res);
    });
  };

  const routePrefix = watched.type === "news" ? "/news" : "/guides";

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/posts"
          backLabel="Guides & News"
          title={id ? "Edit post" : "New guide or news post"}
          subtitle="Editorial guides and regulatory or research news updates."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref={
                watched.slug ? `${routePrefix}/${watched.slug}` : undefined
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
              <CardTitle>Post metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel required>Title</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="How peptide reconstitution maths works"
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
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Type</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <option value="guide">Guide</option>
                          <option value="news">News</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                      <FormDescription>
                        Public URL: {routePrefix}/{watched.slug || "..."}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="publishedAt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Published date</FormLabel>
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
                      <FormDescription>
                        Set automatically on first publish if left blank.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="dek"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Dek (short summary)</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} />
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

              <FormField
                control={form.control}
                name="coverImage"
                render={({ field, fieldState }) => (
                  <ImageUploadField
                    label="Cover image or diagram (optional)"
                    value={field.value}
                    onChange={field.onChange}
                    uploadConfig={uploadConfig}
                    error={fieldState.error?.message}
                  />
                )}
              />

              <FormField
                control={form.control}
                name="keyTakeaways"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Key takeaways (TL;DR)</FormLabel>
                    <StringListEditor
                      values={field.value}
                      onChange={field.onChange}
                      placeholder="Add takeaway bullet..."
                      addLabel="Add takeaway"
                      itemLabel="Takeaway"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Article body (Markdown)</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Body</FormLabel>
                    <MarkdownEditor
                      id="post-body"
                      value={field.value}
                      onChange={field.onChange}
                      autoLinks={autoLinks}
                      ariaLabel="Post Markdown body"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Linked records &amp; attribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="relatedPeptides"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Related peptides</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.peptides}
                      placeholder="Search peptides..."
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="studies"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cited studies</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.studies}
                      placeholder="Search studies..."
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="relatedPosts"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Related guides &amp; news</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.posts}
                      excludeId={id ?? undefined}
                      placeholder="Search posts..."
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
