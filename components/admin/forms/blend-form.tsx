"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  deleteAdminDocumentAction,
  markReviewedTodayAction,
  saveAdminDocumentAction,
  setPublishStatusAction,
  type AdminMutationResult,
} from "@/app/(admin)/admin/content-actions";
import {
  ArrayItemHeader,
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { blendToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import type { AutoLinkEntry } from "@/lib/data/types";
import {
  BLEND_MAX_COMPONENTS,
  blendSchema,
  type ContentStatus,
} from "@/lib/schemas/index";

interface BlendFormValues {
  name: string;
  slug: string;
  summary: string;
  metaDescription: string;
  components: Array<{ peptide: string; mg: number }>;
  commonVialSizes: string[];
  notes: string;
  combinationEvidence: string;
  studies: string[];
  faqs: Array<{ question: string; answer: string }>;
  author: string | null;
  reviewer: string | null;
  lastReviewed: string | null;
  status: ContentStatus;
  sample: boolean;
}

export interface BlendFormProps {
  id: string | null;
  initialData: Partial<BlendFormValues> & { updatedAt?: string };
  references: AdminReferenceBundle;
  autoLinks: readonly AutoLinkEntry[];
  initialNotice?: string | null;
}

export function BlendForm({
  id,
  initialData,
  references,
  autoLinks,
  initialNotice,
}: BlendFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isMarkingReviewed, setIsMarkingReviewed] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<BlendFormValues>({
    resolver: createZodFormResolver<BlendFormValues>(blendSchema),
    defaultValues: {
      name: initialData.name ?? "",
      slug: initialData.slug ?? "",
      summary: initialData.summary ?? "",
      metaDescription: initialData.metaDescription ?? "",
      components: initialData.components ?? [
        { peptide: "", mg: 5 },
        { peptide: "", mg: 5 },
      ],
      commonVialSizes: initialData.commonVialSizes ?? [],
      notes: initialData.notes ?? "",
      combinationEvidence: initialData.combinationEvidence ?? "",
      studies: initialData.studies ?? [],
      faqs: initialData.faqs ?? [],
      author: initialData.author ?? null,
      reviewer: initialData.reviewer ?? null,
      lastReviewed: initialData.lastReviewed ?? null,
      status: initialData.status ?? "draft",
      sample: initialData.sample ?? false,
    },
  });

  const componentFields = useFieldArray({
    control: form.control,
    name: "components",
  });

  const watched = useWatch({ control: form.control });

  const checklist = useMemo(
    () =>
      runPrePublishChecklist(
        blendToChecklistInput({
          name: watched.name,
          metaDescription: watched.metaDescription,
          summary: watched.summary,
          notes: watched.notes,
          combinationEvidence: watched.combinationEvidence,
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
          section: "blends",
          id,
          data: {
            ...values,
            components: values.components.map((c) => ({
              peptide: c.peptide,
              mg: Number(c.mg),
            })),
            status: targetStatus,
          },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/blends/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
        section: "blends",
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
          section: "blends",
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
      const res = await deleteAdminDocumentAction({ section: "blends", id });
      if (res.ok) router.push("/admin/blends");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/blends"
          backLabel="Blends"
          title={id ? "Edit blend" : "New blend"}
          subtitle="Multi-peptide blend containing 2–4 component peptides."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref={
                watched.slug ? `/peptides/blends/${watched.slug}` : undefined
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
              <CardTitle>Blend details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Blend name</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. BPC-157 + TB-500"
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
              </div>

              <FormField
                control={form.control}
                name="summary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Summary</FormLabel>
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

              <FormField
                control={form.control}
                name="commonVialSizes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Common vial sizes</FormLabel>
                    <StringListEditor
                      values={field.value}
                      onChange={field.onChange}
                      placeholder="e.g. 5 mg / 5 mg (10 mg total)"
                      addLabel="Add vial size"
                      itemLabel="Vial size"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Component peptides (2–4)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {componentFields.fields.map((item, index) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border bg-paper/45 p-3.5"
                >
                  <ArrayItemHeader
                    index={index}
                    total={componentFields.fields.length}
                    label="Component"
                    onMoveUp={() => componentFields.move(index, index - 1)}
                    onMoveDown={() => componentFields.move(index, index + 1)}
                    onRemove={() => componentFields.remove(index)}
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
                    <FormField
                      control={form.control}
                      name={`components.${index}.peptide`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel required>Peptide</FormLabel>
                          <SingleReferencePicker
                            value={field.value || null}
                            onChange={(val) => field.onChange(val ?? "")}
                            options={references.peptides}
                            allowClear={false}
                            placeholder="Search peptide..."
                          />
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`components.${index}.mg`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel required>Amount (mg)</FormLabel>
                          <FormControl>
                            <Input
                              compact
                              type="number"
                              step="any"
                              min={0.01}
                              value={field.value}
                              onChange={(e) =>
                                field.onChange(
                                  Number.parseFloat(e.target.value) || 0,
                                )
                              }
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="light"
                shape="compact"
                size="compact"
                disabled={componentFields.fields.length >= BLEND_MAX_COMPONENTS}
                onClick={() => componentFields.append({ peptide: "", mg: 5 })}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add component</span>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Blend notes (Markdown)</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Notes</FormLabel>
                    <MarkdownEditor
                      id="blend-notes"
                      value={field.value}
                      onChange={field.onChange}
                      autoLinks={autoLinks}
                      ariaLabel="Blend Markdown notes"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Evidence for the combination</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="combinationEvidence"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>What is known about the mix itself</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={4}
                        placeholder="Leave empty when no study has tested this combination. The page then says so."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="studies"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Studies of the combination</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.studies}
                      placeholder="Search studies by title, short name, or PMID..."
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
