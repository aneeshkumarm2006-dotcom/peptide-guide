"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import {
  deleteAdminDocumentAction,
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
import { pageToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import type { AutoLinkEntry } from "@/lib/data/types";
import {
  PAGE_CATEGORIES,
  sitePageSchema,
  type ContentStatus,
  type PageCategory,
} from "@/lib/schemas/index";

interface SitePageFormValues {
  title: string;
  slug: string;
  eyebrow: string;
  subtitle: string;
  metaDescription: string;
  category: PageCategory;
  body: string;
  faqs: Array<{ question: string; answer: string }>;
  legalReviewStatus: string;
  status: ContentStatus;
  sample: boolean;
}

export interface PageFormProps {
  id: string | null;
  initialData: Partial<SitePageFormValues> & { updatedAt?: string };
  autoLinks: readonly AutoLinkEntry[];
  initialNotice?: string | null;
}

export function PageForm({
  id,
  initialData,
  autoLinks,
  initialNotice,
}: PageFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<SitePageFormValues>({
    resolver: createZodFormResolver<SitePageFormValues>(sitePageSchema),
    defaultValues: {
      title: initialData.title ?? "",
      slug: initialData.slug ?? "",
      eyebrow: initialData.eyebrow ?? "",
      subtitle: initialData.subtitle ?? "",
      metaDescription: initialData.metaDescription ?? "",
      category: initialData.category ?? "trust",
      body: initialData.body ?? "",
      faqs: initialData.faqs ?? [],
      legalReviewStatus: initialData.legalReviewStatus ?? "",
      status: initialData.status ?? "draft",
      sample: initialData.sample ?? false,
    },
  });

  const watched = useWatch({ control: form.control });

  const checklist = useMemo(
    () =>
      runPrePublishChecklist(
        pageToChecklistInput({
          title: watched.title,
          eyebrow: watched.eyebrow,
          subtitle: watched.subtitle,
          metaDescription: watched.metaDescription,
          body: watched.body,
          faqs: (watched.faqs ?? []).map((f) => ({
            question: f.question ?? "",
            answer: f.answer ?? "",
          })),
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
          section: "pages",
          id,
          data: {
            ...values,
            legalReviewStatus: values.legalReviewStatus.trim() || null,
            status: targetStatus,
          },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/pages/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
        section: "pages",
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

  const handleDelete = () => {
    if (!id) return;
    startTransition(async () => {
      const res = await deleteAdminDocumentAction({ section: "pages", id });
      if (res.ok) {
        router.push("/admin/pages");
      } else {
        setFeedback(res);
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/pages"
          backLabel="Trust & Utility Pages"
          title={id ? "Edit trust or utility page" : "New trust or utility page"}
          subtitle="Editorial copy for trust, legal, and utility pages. Internal legal-review flags stay hidden from public visitors."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref={watched.slug ? `/${watched.slug}` : undefined}
              updatedAt={initialData.updatedAt}
              onSaveDraft={() => submitWithStatus("draft")}
              onPublish={() => submitWithStatus("published")}
              onUnpublish={id ? handleUnpublish : undefined}
              onDelete={id ? handleDelete : undefined}
            />
          }
        >
          <Card>
            <CardHeader>
              <CardTitle>Page details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel required>Title (H1)</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. Editorial policy"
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
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Category</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink"
                        >
                          {PAGE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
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
                          placeholder="editorial-policy"
                          {...field}
                          onChange={(e) => {
                            setSlugTouched(true);
                            field.onChange(e);
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        Public route: /{watched.slug || "..."}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="eyebrow"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Eyebrow label</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. Standards"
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
                name="subtitle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Subtitle / lead paragraph</FormLabel>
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
                    <FormDescription>
                      {(watched.metaDescription ?? "").length} / 320 characters.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="legalReviewStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Internal legal-review flag (not shown publicly)</FormLabel>
                    <FormControl>
                      <Input
                        compact
                        placeholder="e.g. Draft pending legal review"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Stored in front matter and MongoDB for editorial tracking only. Never rendered on public pages.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Body copy (Markdown)</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Body</FormLabel>
                    <MarkdownEditor
                      id="page-body"
                      value={field.value}
                      onChange={field.onChange}
                      autoLinks={autoLinks}
                      ariaLabel="Page Markdown body"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Structured FAQs (optional)</CardTitle>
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
