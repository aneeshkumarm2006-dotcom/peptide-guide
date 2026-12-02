"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { History, Plus } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  deleteAdminDocumentAction,
  saveAdminDocumentAction,
  setPublishStatusAction,
  type AdminMutationResult,
} from "@/app/(admin)/admin/content-actions";
import {
  ArrayItemHeader,
  StringListEditor,
} from "@/components/admin/array-editors";
import { EditorPageLayout } from "@/components/admin/editor-shell";
import { createZodFormResolver } from "@/components/admin/form-helpers";
import { PublishPanel } from "@/components/admin/publish-panel";
import { SingleReferencePicker } from "@/components/admin/reference-picker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { regulatoryToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import {
  listChangedRegulatoryFields,
  type TrackedRegulatoryStatusSnapshot,
} from "@/lib/admin/regulatory-changelog";
import {
  LEGAL_STATUSES,
  regulatoryEntrySchema,
  type ContentStatus,
  type CountryNote,
  type LegalStatus,
} from "@/lib/schemas/index";

interface RegulatoryChangeLogFormRow {
  date: string;
  field: string;
  from: string;
  to: string;
  sourceUrl: string;
  summary: string;
}

interface RegulatoryFormValues {
  peptide: string;
  slug: string;
  legalStatus: LegalStatus;
  fdaStatus: string;
  approvedBrands: string[];
  compounding503A: string;
  compounding503B: string;
  compoundingSummary: string;
  rxRequired: boolean;
  wadaStatus: string;
  countryNotes: CountryNote[];
  sourceUrl: string;
  sourceTitle: string;
  checkedDate: string;
  changeLog: RegulatoryChangeLogFormRow[];
  status: ContentStatus;
  sample: boolean;
}

export interface RegulatoryFormProps {
  id: string | null;
  initialData: Partial<RegulatoryFormValues> & { updatedAt?: string };
  references: AdminReferenceBundle;
  initialNotice?: string | null;
}

export function RegulatoryForm({
  id,
  initialData,
  references,
  initialNotice,
}: RegulatoryFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const [savedSnapshot, setSavedSnapshot] =
    useState<TrackedRegulatoryStatusSnapshot | null>(() =>
      id
        ? {
            legalStatus: initialData.legalStatus ?? "research-only",
            fdaStatus: initialData.fdaStatus ?? "",
            compounding503A: initialData.compounding503A ?? "",
            compounding503B: initialData.compounding503B ?? "",
            rxRequired: initialData.rxRequired ?? false,
            wadaStatus: initialData.wadaStatus ?? "",
            sourceUrl: initialData.sourceUrl ?? "",
          }
        : null,
    );

  const form = useForm<RegulatoryFormValues>({
    resolver: createZodFormResolver<RegulatoryFormValues>(regulatoryEntrySchema),
    defaultValues: {
      peptide: initialData.peptide ?? "",
      slug: initialData.slug ?? "",
      legalStatus: initialData.legalStatus ?? "research-only",
      fdaStatus: initialData.fdaStatus ?? "",
      approvedBrands: initialData.approvedBrands ?? [],
      compounding503A: initialData.compounding503A ?? "",
      compounding503B: initialData.compounding503B ?? "",
      compoundingSummary: initialData.compoundingSummary ?? "",
      rxRequired: initialData.rxRequired ?? false,
      wadaStatus: initialData.wadaStatus ?? "",
      countryNotes: initialData.countryNotes ?? [],
      sourceUrl: initialData.sourceUrl ?? "",
      sourceTitle: initialData.sourceTitle ?? "",
      checkedDate:
        initialData.checkedDate ?? new Date().toISOString().slice(0, 10),
      changeLog: initialData.changeLog ?? [],
      status: initialData.status ?? "draft",
      sample: initialData.sample ?? false,
    },
  });

  const countryNoteFields = useFieldArray({
    control: form.control,
    name: "countryNotes",
  });
  const changeLogFields = useFieldArray({
    control: form.control,
    name: "changeLog",
  });

  const watched = useWatch({ control: form.control });

  const pendingStatusChanges = useMemo(
    () =>
      listChangedRegulatoryFields(savedSnapshot, {
        legalStatus: watched.legalStatus ?? "research-only",
        fdaStatus: watched.fdaStatus ?? "",
        compounding503A: watched.compounding503A ?? "",
        compounding503B: watched.compounding503B ?? "",
        rxRequired: watched.rxRequired ?? false,
        wadaStatus: watched.wadaStatus ?? "",
        sourceUrl: watched.sourceUrl ?? "",
      }),
    [savedSnapshot, watched],
  );

  const checklist = useMemo(
    () =>
      runPrePublishChecklist(
        regulatoryToChecklistInput({
          slug: watched.slug,
          fdaStatus: watched.fdaStatus,
          compounding503A: watched.compounding503A,
          compounding503B: watched.compounding503B,
          compoundingSummary: watched.compoundingSummary,
          wadaStatus: watched.wadaStatus,
          sourceUrl: watched.sourceUrl,
          countryNotes: (watched.countryNotes ?? []).map((n) => ({
            region: n.region ?? "",
            note: n.note ?? "",
            sourceUrl: n.sourceUrl || undefined,
          })),
          changeLog: (watched.changeLog ?? []).map((c) => ({
            date: new Date(c.date || "2026-01-01"),
            field: c.field ?? "",
            from: c.from ?? "",
            to: c.to ?? "",
            sourceUrl: c.sourceUrl ?? "",
            summary: c.summary || undefined,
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
          section: "regulatory",
          id,
          data: { ...values, status: targetStatus },
        });
        setFeedback(res);
        if (res.ok) {
          setSavedSnapshot({
            legalStatus: values.legalStatus,
            fdaStatus: values.fdaStatus,
            compounding503A: values.compounding503A,
            compounding503B: values.compounding503B,
            rxRequired: values.rxRequired,
            wadaStatus: values.wadaStatus,
            sourceUrl: values.sourceUrl,
          });
          if (!id) {
            router.replace(
              `/admin/regulatory/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
        section: "regulatory",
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
      const res = await deleteAdminDocumentAction({
        section: "regulatory",
        id,
      });
      if (res.ok) router.push("/admin/regulatory");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/regulatory"
          backLabel="Legal Status"
          title={id ? "Edit legal status entry" : "New legal status entry"}
          subtitle="Regulatory metadata feeding the public Legal Status Tracker. Status edits append to changeLog automatically."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref="/tools/legal-status"
              updatedAt={initialData.updatedAt}
              onSaveDraft={() => submitWithStatus("draft")}
              onPublish={() => submitWithStatus("published")}
              onUnpublish={id ? handleUnpublish : undefined}
              onDelete={id ? handleDelete : undefined}
            />
          }
        >
          {pendingStatusChanges.length > 0 ? (
            <Alert variant="info" data-testid="regulatory-changelog-preview">
              <div className="flex items-start gap-2.5">
                <History className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <AlertTitle>Automatic change-log entry pending</AlertTitle>
                  <AlertDescription>
                    Saving will automatically append to{" "}
                    <code className="font-mono text-[12px]">changeLog</code> for:{" "}
                    {pendingStatusChanges.join(", ")}.
                  </AlertDescription>
                </div>
              </div>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Status &amp; primary source</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="peptide"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Peptide</FormLabel>
                      <SingleReferencePicker
                        value={field.value || null}
                        onChange={(val) => {
                          field.onChange(val ?? "");
                          if (!id && val && !form.getValues("slug")) {
                            const match = references.peptides.find(
                              (p) => p.id === val,
                            );
                            const slug = match?.sublabel?.replace(/^\//, "");
                            if (slug) form.setValue("slug", slug);
                          }
                        }}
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
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Slug</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          className="font-mono text-[13px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="legalStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Legal status (D7)</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink"
                        >
                          {LEGAL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="checkedDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Checked date</FormLabel>
                      <FormControl>
                        <Input compact type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex items-end pb-2">
                  <FormField
                    control={form.control}
                    name="rxRequired"
                    render={({ field }) => (
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="reg-rxRequired"
                          checked={field.value}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                        />
                        <Label htmlFor="reg-rxRequired">
                          Prescription required
                        </Label>
                      </div>
                    )}
                  />
                </div>
              </div>

              <FormField
                control={form.control}
                name="fdaStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Regulatory status detail</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="compounding503A"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>503A detail</FormLabel>
                      <FormControl>
                        <Textarea rows={2} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="compounding503B"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>503B detail</FormLabel>
                      <FormControl>
                        <Textarea rows={2} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="compoundingSummary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>
                      Public compounding summary (neutral Western copy, D7)
                    </FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="wadaStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>WADA status</FormLabel>
                      <FormControl>
                        <Input compact {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sourceTitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Primary source title</FormLabel>
                      <FormControl>
                        <Input compact {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="sourceUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Primary source URL (allowlisted)</FormLabel>
                    <FormControl>
                      <Input
                        compact
                        placeholder="https://www.fda.gov/..."
                        className="font-mono text-[13px]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="approvedBrands"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Approved brand names</FormLabel>
                    <StringListEditor
                      values={field.value}
                      onChange={field.onChange}
                      placeholder="e.g. Ozempic, Wegovy"
                      addLabel="Add brand"
                      itemLabel="Brand"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Change log</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {changeLogFields.fields.length > 0 ? (
                changeLogFields.fields.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-paper/45 p-3.5"
                  >
                    <ArrayItemHeader
                      index={index}
                      total={changeLogFields.fields.length}
                      label="Change log"
                      onMoveUp={() => changeLogFields.move(index, index - 1)}
                      onMoveDown={() => changeLogFields.move(index, index + 1)}
                      onRemove={() => changeLogFields.remove(index)}
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <Input
                        compact
                        aria-label={`Change log ${index + 1} date`}
                        type="date"
                        {...form.register(`changeLog.${index}.date`)}
                      />
                      <Input
                        compact
                        aria-label={`Change log ${index + 1} field`}
                        placeholder="Field (e.g. legalStatus)"
                        {...form.register(`changeLog.${index}.field`)}
                      />
                      <Input
                        compact
                        aria-label={`Change log ${index + 1} previous value`}
                        placeholder="Previous value"
                        {...form.register(`changeLog.${index}.from`)}
                      />
                      <Input
                        compact
                        aria-label={`Change log ${index + 1} new value`}
                        placeholder="New value"
                        {...form.register(`changeLog.${index}.to`)}
                      />
                      <Input
                        compact
                        aria-label={`Change log ${index + 1} source URL`}
                        placeholder="Source URL"
                        className="font-mono text-[13px] sm:col-span-2"
                        {...form.register(`changeLog.${index}.sourceUrl`)}
                      />
                      <Input
                        compact
                        aria-label={`Change log ${index + 1} summary`}
                        placeholder="Summary (optional)"
                        className="sm:col-span-2"
                        {...form.register(`changeLog.${index}.summary`)}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="rounded-lg border border-dashed border-border bg-paper/40 px-3 py-2.5 text-[13px] text-eyebrow">
                  No change-log entries yet. Changing any status field above and
                  saving appends an entry automatically.
                </p>
              )}

              <Button
                type="button"
                variant="light"
                shape="compact"
                size="compact"
                onClick={() =>
                  changeLogFields.append({
                    date: new Date().toISOString().slice(0, 10),
                    field: "legalStatus",
                    from: "",
                    to: "",
                    sourceUrl: form.getValues("sourceUrl") || "",
                    summary: "",
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add change-log entry</span>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Internal regulatory notes (not shown as region UI)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {countryNoteFields.fields.map((item, index) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border bg-paper/45 p-3.5"
                >
                  <ArrayItemHeader
                    index={index}
                    total={countryNoteFields.fields.length}
                    label="Note"
                    onMoveUp={() => countryNoteFields.move(index, index - 1)}
                    onMoveDown={() => countryNoteFields.move(index, index + 1)}
                    onRemove={() => countryNoteFields.remove(index)}
                  />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Input
                      compact
                      aria-label={`Regulatory note ${index + 1} region`}
                      placeholder="Jurisdiction / agency tag"
                      {...form.register(`countryNotes.${index}.region`)}
                    />
                    <Input
                      compact
                      aria-label={`Regulatory note ${index + 1} source URL`}
                      placeholder="Source URL (optional)"
                      className="font-mono text-[13px]"
                      {...form.register(`countryNotes.${index}.sourceUrl`)}
                    />
                  </div>
                  <Textarea
                    rows={2}
                    aria-label={`Regulatory note ${index + 1} body`}
                    placeholder="Regulatory note"
                    className="mt-2.5"
                    {...form.register(`countryNotes.${index}.note`)}
                  />
                </div>
              ))}

              <Button
                type="button"
                variant="light"
                shape="compact"
                size="compact"
                onClick={() =>
                  countryNoteFields.append({
                    region: "",
                    note: "",
                    sourceUrl: "",
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add regulatory note</span>
              </Button>
            </CardContent>
          </Card>
        </EditorPageLayout>
      </form>
    </Form>
  );
}
