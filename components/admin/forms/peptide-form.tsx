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
import { Checkbox } from "@/components/ui/checkbox";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { runPeptidePublishChecklist } from "@/lib/admin/peptide-publish";
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import type { AutoLinkEntry } from "@/lib/data/types";
import {
  EVIDENCE_GRADES,
  INTERACTION_SEVERITIES,
  LEGAL_STATUSES,
  SIDE_EFFECT_SEVERITIES,
  SYRINGE_TYPES,
  peptideSchema,
  type ContentStatus,
  type EvidenceGrade,
  type HalfLifeData,
  type InteractionItem,
  type LabelDose,
  type LegalStatus,
  type MixedShelfLife,
  type PerVialNote,
  type PriceRange,
  type ReconstitutionPreset,
  type SideEffectItem,
  type StudyDoseRange,
} from "@/lib/schemas/index";

interface PeptideFormValues {
  name: string;
  slug: string;
  aliases: string[];
  category: string;
  isPeptide: boolean;
  chemicalClass: string;
  summary: string;
  metaDescription: string;
  keyTakeaways: string[];
  mechanism: string;
  body: string;
  evidenceGrade: EvidenceGrade;
  evidenceSummary: string;
  routes: string[];
  halfLife: string;
  storageDry: string;
  storageMixed: string;
  wadaStatus: string;
  rxRequired: boolean;
  reconstitutionPreset: ReconstitutionPreset | null;
  labelDoses: LabelDose[];
  studyDoseRanges: StudyDoseRange[];
  sideEffects: SideEffectItem[];
  contraindications: string[];
  interactions: InteractionItem[];
  legalStatus: LegalStatus;
  regulatoryEntry: string | null;
  priceRanges: PriceRange[];
  priceCheckedDate: string | null;
  costNotes: string;
  costMetaDescription: string;
  halfLifeData: HalfLifeData | null;
  mixedShelfLife: MixedShelfLife[];
  perVialNotes: PerVialNote[];
  legalAccessSummary: string;
  goals: string[];
  relatedPeptides: string[];
  studies: string[];
  faqs: Array<{ question: string; answer: string }>;
  author: string | null;
  reviewer: string | null;
  lastReviewed: string | null;
  status: ContentStatus;
  popularRank: number | null;
  sample: boolean;
}

export interface PeptideFormProps {
  id: string | null;
  initialData: Partial<PeptideFormValues> & { updatedAt?: string };
  references: AdminReferenceBundle;
  autoLinks: readonly AutoLinkEntry[];
  initialNotice?: string | null;
}

/** Turns a blank text box into `undefined`, so optional URL and select fields pass validation. */
function blankToUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

const LEGAL_STATUS_LABELS: Record<LegalStatus, string> = {
  approved: "Approved",
  compoundable: "Compoundable",
  "research-only": "Research only",
  restricted: "Restricted",
};

export function PeptideForm({
  id,
  initialData,
  references,
  autoLinks,
  initialNotice,
}: PeptideFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isMarkingReviewed, setIsMarkingReviewed] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<PeptideFormValues>({
    resolver: createZodFormResolver<PeptideFormValues>(peptideSchema),
    defaultValues: {
      name: initialData.name ?? "",
      slug: initialData.slug ?? "",
      aliases: initialData.aliases ?? [],
      category: initialData.category ?? "",
      isPeptide: initialData.isPeptide ?? true,
      chemicalClass: initialData.chemicalClass ?? "",
      summary: initialData.summary ?? "",
      metaDescription: initialData.metaDescription ?? "",
      keyTakeaways: initialData.keyTakeaways ?? [],
      mechanism: initialData.mechanism ?? "",
      body: initialData.body ?? "",
      evidenceGrade: initialData.evidenceGrade ?? "C",
      evidenceSummary: initialData.evidenceSummary ?? "",
      routes: initialData.routes ?? ["Subcutaneous"],
      halfLife: initialData.halfLife ?? "",
      storageDry: initialData.storageDry ?? "",
      storageMixed: initialData.storageMixed ?? "",
      wadaStatus: initialData.wadaStatus ?? "",
      rxRequired: initialData.rxRequired ?? false,
      reconstitutionPreset: initialData.reconstitutionPreset ?? null,
      labelDoses: initialData.labelDoses ?? [],
      studyDoseRanges: initialData.studyDoseRanges ?? [],
      sideEffects: initialData.sideEffects ?? [],
      contraindications: initialData.contraindications ?? [],
      interactions: initialData.interactions ?? [],
      legalStatus: initialData.legalStatus ?? "research-only",
      regulatoryEntry: initialData.regulatoryEntry ?? null,
      priceRanges: initialData.priceRanges ?? [],
      priceCheckedDate: initialData.priceCheckedDate ?? null,
      costNotes: initialData.costNotes ?? "",
      costMetaDescription: initialData.costMetaDescription ?? "",
      halfLifeData: initialData.halfLifeData ?? null,
      mixedShelfLife: initialData.mixedShelfLife ?? [],
      perVialNotes: initialData.perVialNotes ?? [],
      legalAccessSummary: initialData.legalAccessSummary ?? "",
      goals: initialData.goals ?? [],
      relatedPeptides: initialData.relatedPeptides ?? [],
      studies: initialData.studies ?? [],
      faqs: initialData.faqs ?? [],
      author: initialData.author ?? null,
      reviewer: initialData.reviewer ?? null,
      lastReviewed: initialData.lastReviewed ?? null,
      status: initialData.status ?? "draft",
      popularRank: initialData.popularRank ?? null,
      sample: initialData.sample ?? false,
    },
  });

  const labelDoseFields = useFieldArray({
    control: form.control,
    name: "labelDoses",
  });
  const studyDoseFields = useFieldArray({
    control: form.control,
    name: "studyDoseRanges",
  });
  const sideEffectFields = useFieldArray({
    control: form.control,
    name: "sideEffects",
  });
  const interactionFields = useFieldArray({
    control: form.control,
    name: "interactions",
  });
  const priceRangeFields = useFieldArray({
    control: form.control,
    name: "priceRanges",
  });
  const mixedShelfLifeFields = useFieldArray({
    control: form.control,
    name: "mixedShelfLife",
  });
  const perVialFields = useFieldArray({
    control: form.control,
    name: "perVialNotes",
  });

  const watched = useWatch({ control: form.control });

  const checklist = useMemo(
    () =>
      runPeptidePublishChecklist({
        name: watched.name,
        metaDescription: watched.metaDescription,
        summary: watched.summary,
        mechanism: watched.mechanism,
        halfLife: watched.halfLife,
        evidenceSummary: watched.evidenceSummary,
        legalAccessSummary: watched.legalAccessSummary,
        keyTakeaways: (watched.keyTakeaways ?? []).filter(
          (s): s is string => typeof s === "string",
        ),
        contraindications: (watched.contraindications ?? []).filter(
          (s): s is string => typeof s === "string",
        ),
        body: watched.body,
        labelDoses: (watched.labelDoses ?? []).map((d) => ({
          indication: d.indication ?? "",
          dose: d.dose ?? "",
          schedule: d.schedule ?? "",
          route: d.route ?? "",
          citation: d.citation ?? "",
          sourceUrl: d.sourceUrl || undefined,
        })),
        priceRanges: (watched.priceRanges ?? []).map((r) => ({
          channel: r.channel ?? "",
          lowUsd: Number(r.lowUsd) || 0,
          highUsd: Number(r.highUsd) || 0,
          unit: r.unit ?? "",
          sourceUrl: r.sourceUrl || undefined,
          sourceLabel: r.sourceLabel || undefined,
        })),
        priceCheckedDate: watched.priceCheckedDate
          ? new Date(watched.priceCheckedDate)
          : null,
        costNotes: watched.costNotes,
        costMetaDescription: watched.costMetaDescription,
        halfLifeData: watched.halfLifeData
          ? {
              hours: Number(watched.halfLifeData.hours) || 0,
              citation: watched.halfLifeData.citation ?? "",
              sourceUrl: watched.halfLifeData.sourceUrl || undefined,
            }
          : null,
        mixedShelfLife: (watched.mixedShelfLife ?? []).map((item) => ({
          condition: item.condition ?? "",
          days: Number(item.days) || 0,
          citation: item.citation ?? "",
          sourceUrl: item.sourceUrl || undefined,
        })),
        perVialNotes: (watched.perVialNotes ?? []).map((entry) => ({
          vialMg: Number(entry.vialMg) || 0,
          notes: entry.notes ?? "",
          metaDescription: entry.metaDescription || undefined,
          status: entry.status ?? "draft",
        })),
        faqs: (watched.faqs ?? []).map((f) => ({
          question: f.question ?? "",
          answer: f.answer ?? "",
        })),
        reviewer: watched.reviewer ?? null,
        lastReviewed: watched.lastReviewed
          ? new Date(watched.lastReviewed)
          : null,
      }),
    [watched],
  );

  const submitWithStatus = (targetStatus: ContentStatus) => {
    form.setValue("status", targetStatus);
    void form.handleSubmit((values) => {
      setFeedback(null);
      startTransition(async () => {
        const res = await saveAdminDocumentAction({
          section: "peptides",
          id,
          data: {
            ...values,
            priceRanges: values.priceRanges.map((r) => ({
              ...r,
              lowUsd: Number(r.lowUsd) || 0,
              highUsd: Number(r.highUsd) || 0,
            })),
            halfLifeData: values.halfLifeData
              ? {
                  ...values.halfLifeData,
                  hours: Number(values.halfLifeData.hours),
                }
              : null,
            mixedShelfLife: values.mixedShelfLife.map((item) => ({
              ...item,
              days: Number(item.days),
            })),
            perVialNotes: values.perVialNotes.map((entry) => ({
              ...entry,
              vialMg: Number(entry.vialMg),
              waterMl: entry.waterMl ? Number(entry.waterMl) : undefined,
              targetDoseMcg: entry.targetDoseMcg
                ? Number(entry.targetDoseMcg)
                : undefined,
            })),
            reconstitutionPreset: values.reconstitutionPreset
              ? {
                  ...values.reconstitutionPreset,
                  vialMg: Number(values.reconstitutionPreset.vialMg),
                  waterMl: Number(values.reconstitutionPreset.waterMl),
                  targetDoseMcg: Number(
                    values.reconstitutionPreset.targetDoseMcg,
                  ),
                }
              : null,
            popularRank: values.popularRank
              ? Number(values.popularRank)
              : null,
            status: targetStatus,
          },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/peptides/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
        section: "peptides",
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
          section: "peptides",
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
      const res = await deleteAdminDocumentAction({ section: "peptides", id });
      if (res.ok) router.push("/admin/peptides");
      else setFeedback(res);
    });
  };

  const hasPreset = Boolean(watched.reconstitutionPreset);

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/peptides"
          backLabel="Peptides"
          title={id ? "Edit peptide profile" : "New peptide profile"}
          subtitle="Full reference profile: quick facts, cited doses, evidence, pricing ranges, and legal status."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref={
                watched.slug ? `/peptides/${watched.slug}` : undefined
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
          {/* Identity & classification */}
          <Card>
            <CardHeader>
              <CardTitle>Identity &amp; classification</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Name</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. Semaglutide"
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
                          placeholder="semaglutide"
                          {...field}
                          onChange={(e) => {
                            setSlugTouched(true);
                            field.onChange(e);
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        Public URL: /peptides/{watched.slug || "..."}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Category</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. GLP-1 receptor agonist"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="evidenceGrade"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Evidence grade (A–D)</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink"
                        >
                          {EVIDENCE_GRADES.map((grade) => (
                            <option key={grade} value={grade}>
                              Grade {grade}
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
                              {LEGAL_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="chemicalClass"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Chemical class</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. Acylated peptide"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="popularRank"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Popular rank (1–8 for home)</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          type="number"
                          min={1}
                          value={field.value ?? ""}
                          onChange={(e) => {
                            const n = Number.parseInt(e.target.value, 10);
                            field.onChange(
                              Number.isFinite(n) && n > 0 ? n : null,
                            );
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex flex-col justify-end gap-2.5 pb-1">
                  <FormField
                    control={form.control}
                    name="isPeptide"
                    render={({ field }) => (
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="peptide-isPeptide"
                          checked={field.value}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                        />
                        <Label htmlFor="peptide-isPeptide">
                          True peptide (uncheck for MK-677 / NAD+)
                        </Label>
                      </div>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="rxRequired"
                    render={({ field }) => (
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="peptide-rxRequired"
                          checked={field.value}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                        />
                        <Label htmlFor="peptide-rxRequired">
                          Prescription required
                        </Label>
                      </div>
                    )}
                  />
                </div>
              </div>

              <FormField
                control={form.control}
                name="aliases"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Aliases &amp; brand names (for search)</FormLabel>
                    <StringListEditor
                      values={field.value}
                      onChange={field.onChange}
                      placeholder="Add alias..."
                      addLabel="Add alias"
                      itemLabel="Alias"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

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
                name="keyTakeaways"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Key takeaways</FormLabel>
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

          {/* Quick facts & mechanism */}
          <Card>
            <CardHeader>
              <CardTitle>Quick facts &amp; pharmacology</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="mechanism"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Mechanism of action</FormLabel>
                    <FormControl>
                      <Textarea rows={3} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="evidenceSummary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Evidence summary</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="routes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Routes of administration</FormLabel>
                    <StringListEditor
                      values={field.value}
                      onChange={field.onChange}
                      placeholder="e.g. Subcutaneous, Oral"
                      addLabel="Add route"
                      itemLabel="Route"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="halfLife"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Half-life</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. ~7 days (168 hours)"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="wadaStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>WADA status</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="e.g. Not prohibited / Prohibited S2"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="storageDry"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Dry / unopened storage</FormLabel>
                      <FormControl>
                        <Input compact {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="storageMixed"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Reconstituted / in-use storage</FormLabel>
                      <FormControl>
                        <Input compact {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Optional reconstitution preset */}
              <div className="rounded-lg border border-border bg-paper/45 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[13.5px]">
                    Reconstitution calculator preset (optional)
                  </Label>
                  <Button
                    type="button"
                    variant="light"
                    shape="compact"
                    size="compact"
                    onClick={() => {
                      if (hasPreset) {
                        form.setValue("reconstitutionPreset", null);
                      } else {
                        form.setValue("reconstitutionPreset", {
                          vialMg: 5,
                          waterMl: 2,
                          targetDoseMcg: 250,
                          syringeType: "U-100",
                          notes: "",
                        });
                      }
                    }}
                  >
                    {hasPreset ? "Remove preset" : "Add preset"}
                  </Button>
                </div>

                {hasPreset ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="space-y-1">
                      <Label htmlFor="preset-vial-mg">Vial (mg)</Label>
                      <Input
                        id="preset-vial-mg"
                        compact
                        type="number"
                        step="any"
                        value={watched.reconstitutionPreset?.vialMg ?? 5}
                        onChange={(e) =>
                          form.setValue(
                            "reconstitutionPreset.vialMg",
                            Number.parseFloat(e.target.value) || 0,
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="preset-water-ml">Water (mL)</Label>
                      <Input
                        id="preset-water-ml"
                        compact
                        type="number"
                        step="any"
                        value={watched.reconstitutionPreset?.waterMl ?? 2}
                        onChange={(e) =>
                          form.setValue(
                            "reconstitutionPreset.waterMl",
                            Number.parseFloat(e.target.value) || 0,
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="preset-target-dose">Target dose (mcg)</Label>
                      <Input
                        id="preset-target-dose"
                        compact
                        type="number"
                        step="any"
                        value={watched.reconstitutionPreset?.targetDoseMcg ?? 250}
                        onChange={(e) =>
                          form.setValue(
                            "reconstitutionPreset.targetDoseMcg",
                            Number.parseFloat(e.target.value) || 0,
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="preset-syringe-type">Syringe</Label>
                      <select
                        id="preset-syringe-type"
                        value={
                          watched.reconstitutionPreset?.syringeType ?? "U-100"
                        }
                        onChange={(e) =>
                          form.setValue(
                            "reconstitutionPreset.syringeType",
                            e.target.value as (typeof SYRINGE_TYPES)[number],
                          )
                        }
                        className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[13.5px] text-ink"
                      >
                        {SYRINGE_TYPES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* Main Markdown body */}
          <Card>
            <CardHeader>
              <CardTitle>Profile body (Markdown)</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Body</FormLabel>
                    <MarkdownEditor
                      id="peptide-body"
                      value={field.value}
                      onChange={field.onChange}
                      autoLinks={autoLinks}
                      currentEntity={
                        watched.slug
                          ? { type: "peptide", slug: watched.slug }
                          : undefined
                      }
                      ariaLabel="Peptide Markdown body"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Dosing tables (PRD §9: label doses vs cited study doses) */}
          <Card>
            <CardHeader>
              <CardTitle>Cited dosing tables (maths, not prescriptions)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Approved label doses */}
              <div className="space-y-3">
                <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  Approved label doses
                </p>
                {labelDoseFields.fields.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-paper/45 p-3.5"
                  >
                    <ArrayItemHeader
                      index={index}
                      total={labelDoseFields.fields.length}
                      label="Label dose"
                      onMoveUp={() => labelDoseFields.move(index, index - 1)}
                      onMoveDown={() => labelDoseFields.move(index, index + 1)}
                      onRemove={() => labelDoseFields.remove(index)}
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        compact
                        aria-label={`Label dose ${index + 1} indication`}
                        placeholder="Indication"
                        {...form.register(`labelDoses.${index}.indication`)}
                      />
                      <Input
                        compact
                        aria-label={`Label dose ${index + 1} dose`}
                        placeholder="Dose (e.g. 0.25 mg -> 2.4 mg)"
                        {...form.register(`labelDoses.${index}.dose`)}
                      />
                      <Input
                        compact
                        aria-label={`Label dose ${index + 1} schedule`}
                        placeholder="Schedule (e.g. Once weekly)"
                        {...form.register(`labelDoses.${index}.schedule`)}
                      />
                      <Input
                        compact
                        aria-label={`Label dose ${index + 1} route`}
                        placeholder="Route (e.g. Subcutaneous)"
                        {...form.register(`labelDoses.${index}.route`)}
                      />
                      <Input
                        compact
                        aria-label={`Label dose ${index + 1} citation`}
                        placeholder="Citation (e.g. Prescribing Information, 2024)"
                        {...form.register(`labelDoses.${index}.citation`)}
                      />
                      <Input
                        compact
                        aria-label={`Label dose ${index + 1} source URL`}
                        placeholder="Source URL (optional, allowlisted domain)"
                        {...form.register(`labelDoses.${index}.sourceUrl`)}
                      />
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="light"
                  shape="compact"
                  size="compact"
                  onClick={() =>
                    labelDoseFields.append({
                      indication: "",
                      dose: "",
                      schedule: "",
                      route: "",
                      citation: "",
                      sourceUrl: "",
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add label dose</span>
                </Button>
              </div>

              {/* Study dose ranges */}
              <div className="space-y-3 border-t border-border-subtle pt-4">
                <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  Study dose ranges (research compounds)
                </p>
                {studyDoseFields.fields.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-paper/45 p-3.5"
                  >
                    <ArrayItemHeader
                      index={index}
                      total={studyDoseFields.fields.length}
                      label="Study dose"
                      onMoveUp={() => studyDoseFields.move(index, index - 1)}
                      onMoveDown={() => studyDoseFields.move(index, index + 1)}
                      onRemove={() => studyDoseFields.remove(index)}
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        compact
                        aria-label={`Study dose ${index + 1} context`}
                        placeholder="Study context (e.g. Rodent tendon model)"
                        {...form.register(`studyDoseRanges.${index}.context`)}
                      />
                      <Input
                        compact
                        aria-label={`Study dose ${index + 1} dose range`}
                        placeholder="Dose range"
                        {...form.register(`studyDoseRanges.${index}.doseRange`)}
                      />
                      <Input
                        compact
                        aria-label={`Study dose ${index + 1} frequency`}
                        placeholder="Frequency"
                        {...form.register(`studyDoseRanges.${index}.frequency`)}
                      />
                      <Input
                        compact
                        aria-label={`Study dose ${index + 1} route`}
                        placeholder="Route"
                        {...form.register(`studyDoseRanges.${index}.route`)}
                      />
                      <Input
                        compact
                        aria-label={`Study dose ${index + 1} citation`}
                        placeholder="Citation"
                        {...form.register(`studyDoseRanges.${index}.citation`)}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          compact
                          aria-label={`Study dose ${index + 1} PMID`}
                          placeholder="PMID"
                          className="font-mono text-[13px]"
                          {...form.register(`studyDoseRanges.${index}.pmid`)}
                        />
                        <Input
                          compact
                          aria-label={`Study dose ${index + 1} DOI`}
                          placeholder="DOI"
                          className="font-mono text-[13px]"
                          {...form.register(`studyDoseRanges.${index}.doi`)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="light"
                  shape="compact"
                  size="compact"
                  onClick={() =>
                    studyDoseFields.append({
                      context: "",
                      doseRange: "",
                      frequency: "",
                      route: "",
                      citation: "",
                      pmid: "",
                      doi: "",
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add study dose range</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Safety: side effects, contraindications, interactions */}
          <Card>
            <CardHeader>
              <CardTitle>Safety, side effects &amp; interactions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-3">
                <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  Side effects
                </p>
                {sideEffectFields.fields.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-paper/45 p-3.5"
                  >
                    <ArrayItemHeader
                      index={index}
                      total={sideEffectFields.fields.length}
                      label="Side effect"
                      onMoveUp={() => sideEffectFields.move(index, index - 1)}
                      onMoveDown={() => sideEffectFields.move(index, index + 1)}
                      onRemove={() => sideEffectFields.remove(index)}
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <Input
                        compact
                        aria-label={`Side effect ${index + 1} name`}
                        placeholder="Effect name (e.g. Nausea)"
                        {...form.register(`sideEffects.${index}.name`)}
                      />
                      <Input
                        compact
                        aria-label={`Side effect ${index + 1} frequency`}
                        placeholder="Frequency (e.g. 20–44%)"
                        {...form.register(`sideEffects.${index}.frequency`)}
                      />
                      <select
                        aria-label={`Side effect ${index + 1} severity`}
                        {...form.register(`sideEffects.${index}.severity`)}
                        className="h-9 rounded-lg border border-input bg-card px-2.5 text-[13.5px] text-ink"
                      >
                        {SIDE_EFFECT_SEVERITIES.map((sev) => (
                          <option key={sev} value={sev}>
                            {sev}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Input
                      compact
                      aria-label={`Side effect ${index + 1} notes`}
                      placeholder="Clinical notes (optional)"
                      className="mt-2.5"
                      {...form.register(`sideEffects.${index}.notes`)}
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="light"
                  shape="compact"
                  size="compact"
                  onClick={() =>
                    sideEffectFields.append({
                      name: "",
                      frequency: "",
                      severity: "common",
                      notes: "",
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add side effect</span>
                </Button>
              </div>

              <FormField
                control={form.control}
                name="contraindications"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contraindications</FormLabel>
                    <StringListEditor
                      values={field.value}
                      onChange={field.onChange}
                      placeholder="Add contraindication..."
                      addLabel="Add contraindication"
                      itemLabel="Contraindication"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-3 border-t border-border-subtle pt-4">
                <p className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
                  Interactions
                </p>
                {interactionFields.fields.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-paper/45 p-3.5"
                  >
                    <ArrayItemHeader
                      index={index}
                      total={interactionFields.fields.length}
                      label="Interaction"
                      onMoveUp={() => interactionFields.move(index, index - 1)}
                      onMoveDown={() => interactionFields.move(index, index + 1)}
                      onRemove={() => interactionFields.remove(index)}
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <Input
                        compact
                        aria-label={`Interaction ${index + 1} substance`}
                        placeholder="Substance / drug class"
                        {...form.register(`interactions.${index}.substance`)}
                      />
                      <select
                        aria-label={`Interaction ${index + 1} severity`}
                        {...form.register(`interactions.${index}.severity`)}
                        className="h-9 rounded-lg border border-input bg-card px-2.5 text-[13.5px] text-ink"
                      >
                        {INTERACTION_SEVERITIES.map((sev) => (
                          <option key={sev} value={sev}>
                            {sev}
                          </option>
                        ))}
                      </select>
                      <Input
                        compact
                        aria-label={`Interaction ${index + 1} citation`}
                        placeholder="Citation (optional)"
                        {...form.register(`interactions.${index}.citation`)}
                      />
                    </div>
                    <Input
                      compact
                      aria-label={`Interaction ${index + 1} mechanism`}
                      placeholder="Mechanism / clinical consequence"
                      className="mt-2.5"
                      {...form.register(`interactions.${index}.mechanism`)}
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="light"
                  shape="compact"
                  size="compact"
                  onClick={() =>
                    interactionFields.append({
                      substance: "",
                      severity: "caution",
                      mechanism: "",
                      citation: "",
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add interaction</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Price ranges & legal access */}
          <Card>
            <CardHeader>
              <CardTitle>Cost ranges &amp; legal access (no sellers)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {priceRangeFields.fields.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-paper/45 p-3.5"
                  >
                    <ArrayItemHeader
                      index={index}
                      total={priceRangeFields.fields.length}
                      label="Price range"
                      onMoveUp={() => priceRangeFields.move(index, index - 1)}
                      onMoveDown={() => priceRangeFields.move(index, index + 1)}
                      onRemove={() => priceRangeFields.remove(index)}
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                      <Input
                        compact
                        aria-label={`Price range ${index + 1} channel`}
                        placeholder="Channel (e.g. Brand list price)"
                        {...form.register(`priceRanges.${index}.channel`)}
                      />
                      <Input
                        compact
                        aria-label={`Price range ${index + 1} low USD`}
                        type="number"
                        min={0}
                        step="any"
                        placeholder="Low USD"
                        {...form.register(`priceRanges.${index}.lowUsd`, {
                          valueAsNumber: true,
                        })}
                      />
                      <Input
                        compact
                        aria-label={`Price range ${index + 1} high USD`}
                        type="number"
                        min={0}
                        step="any"
                        placeholder="High USD"
                        {...form.register(`priceRanges.${index}.highUsd`, {
                          valueAsNumber: true,
                        })}
                      />
                      <Input
                        compact
                        aria-label={`Price range ${index + 1} unit`}
                        placeholder="Unit (e.g. per month)"
                        {...form.register(`priceRanges.${index}.unit`)}
                      />
                    </div>
                    <Input
                      compact
                      aria-label={`Price range ${index + 1} notes`}
                      placeholder="Notes (optional — never name vendors or pharmacies)"
                      className="mt-2.5"
                      {...form.register(`priceRanges.${index}.notes`)}
                    />
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_2fr]">
                      <Input
                        compact
                        aria-label={`Price range ${index + 1} source name`}
                        placeholder="Source name (e.g. NADAC survey)"
                        {...form.register(`priceRanges.${index}.sourceLabel`)}
                      />
                      <Input
                        compact
                        type="url"
                        aria-label={`Price range ${index + 1} source link`}
                        placeholder="Source link (public, non-seller; add one when the source has a stable page)"
                        {...form.register(`priceRanges.${index}.sourceUrl`, {
                          setValueAs: blankToUndefined,
                        })}
                      />
                    </div>
                  </div>
                ))}

                <Button
                  type="button"
                  variant="light"
                  shape="compact"
                  size="compact"
                  onClick={() =>
                    priceRangeFields.append({
                      channel: "",
                      lowUsd: 0,
                      highUsd: 0,
                      unit: "per month",
                      notes: "",
                      sourceLabel: "",
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add price range</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="priceCheckedDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Price checked date</FormLabel>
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
                        Required whenever price ranges are populated.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="regulatoryEntry"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Linked legal-status entry</FormLabel>
                      <SingleReferencePicker
                        value={field.value}
                        onChange={field.onChange}
                        options={references.regulatory}
                        placeholder="Search legal status entries..."
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="legalAccessSummary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>How people access it legally (no providers)</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Cost explainer page copy */}
          <Card>
            <CardHeader>
              <CardTitle>Cost explainer page (/peptides/…/cost)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-[13px] leading-[1.5] text-muted-foreground">
                The cost page is published only when this copy is filled in and
                the price ranges above each name a public, non-seller source and
                carry a checked date. Leave the copy empty to keep the page
                off.
              </p>
              <FormField
                control={form.control}
                name="costMetaDescription"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cost page meta description</FormLabel>
                    <FormControl>
                      <Textarea rows={2} maxLength={320} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="costNotes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cost explainer (Markdown)</FormLabel>
                    <MarkdownEditor
                      id="peptide-cost-notes"
                      value={field.value}
                      onChange={field.onChange}
                      autoLinks={autoLinks}
                      ariaLabel="Cost explainer Markdown"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Cited tool data: half-life and shelf life */}
          <Card>
            <CardHeader>
              <CardTitle>Cited tool data (half-life and shelf life)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-[13px] leading-[1.5] text-muted-foreground">
                These feed the half-life and shelf-life tools. Add a figure only
                when a label or a study states it. A peptide with no cited
                figure does not appear in the tool.
              </p>

              <div className="rounded-lg border border-border bg-paper/45 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[13.5px]">Cited half-life</Label>
                  <Button
                    type="button"
                    variant="light"
                    shape="compact"
                    size="compact"
                    onClick={() =>
                      form.setValue(
                        "halfLifeData",
                        watched.halfLifeData
                          ? null
                          : { hours: 24, citation: "" },
                      )
                    }
                  >
                    {watched.halfLifeData ? "Remove half-life" : "Add half-life"}
                  </Button>
                </div>
                {watched.halfLifeData ? (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                    <Input
                      compact
                      type="number"
                      step="any"
                      min={0}
                      aria-label="Half-life in hours"
                      placeholder="Half-life (hours)"
                      {...form.register("halfLifeData.hours", {
                        valueAsNumber: true,
                      })}
                    />
                    <Input
                      compact
                      aria-label="Half-life citation"
                      placeholder="Citation (e.g. prescribing label, author year)"
                      className="sm:col-span-3"
                      {...form.register("halfLifeData.citation")}
                    />
                    <Input
                      compact
                      type="url"
                      aria-label="Half-life source link"
                      placeholder="Source link"
                      className="sm:col-span-2"
                      {...form.register("halfLifeData.sourceUrl", {
                        setValueAs: blankToUndefined,
                      })}
                    />
                    <Input
                      compact
                      aria-label="Half-life PMID"
                      placeholder="PMID"
                      {...form.register("halfLifeData.pmid")}
                    />
                    <Input
                      compact
                      aria-label="Half-life DOI"
                      placeholder="DOI"
                      {...form.register("halfLifeData.doi")}
                    />
                    <Input
                      compact
                      aria-label="Half-life notes"
                      placeholder="Notes (population, route, dose studied)"
                      className="sm:col-span-4"
                      {...form.register("halfLifeData.notes")}
                    />
                  </div>
                ) : (
                  <p className="text-[13px] text-muted-foreground">
                    No cited half-life. The peptide is left out of the half-life
                    tool.
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <Label className="text-[13.5px]">
                  Cited storage limits after mixing
                </Label>
                {mixedShelfLifeFields.fields.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-paper/45 p-3.5"
                  >
                    <ArrayItemHeader
                      index={index}
                      total={mixedShelfLifeFields.fields.length}
                      label="Storage limit"
                      onMoveUp={() => mixedShelfLifeFields.move(index, index - 1)}
                      onMoveDown={() =>
                        mixedShelfLifeFields.move(index, index + 1)
                      }
                      onRemove={() => mixedShelfLifeFields.remove(index)}
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                      <Input
                        compact
                        aria-label={`Storage limit ${index + 1} condition`}
                        placeholder="Condition (e.g. Refrigerated, 2–8 °C)"
                        className="sm:col-span-3"
                        {...form.register(`mixedShelfLife.${index}.condition`)}
                      />
                      <Input
                        compact
                        type="number"
                        step="any"
                        min={0}
                        aria-label={`Storage limit ${index + 1} days`}
                        placeholder="Days"
                        {...form.register(`mixedShelfLife.${index}.days`, {
                          valueAsNumber: true,
                        })}
                      />
                      <Input
                        compact
                        aria-label={`Storage limit ${index + 1} citation`}
                        placeholder="Citation"
                        className="sm:col-span-2"
                        {...form.register(`mixedShelfLife.${index}.citation`)}
                      />
                      <Input
                        compact
                        type="url"
                        aria-label={`Storage limit ${index + 1} source link`}
                        placeholder="Source link"
                        className="sm:col-span-2"
                        {...form.register(`mixedShelfLife.${index}.sourceUrl`, {
                          setValueAs: blankToUndefined,
                        })}
                      />
                      <Input
                        compact
                        aria-label={`Storage limit ${index + 1} PMID`}
                        placeholder="PMID"
                        {...form.register(`mixedShelfLife.${index}.pmid`)}
                      />
                      <Input
                        compact
                        aria-label={`Storage limit ${index + 1} DOI`}
                        placeholder="DOI"
                        {...form.register(`mixedShelfLife.${index}.doi`)}
                      />
                      <Input
                        compact
                        aria-label={`Storage limit ${index + 1} notes`}
                        placeholder="Notes (optional)"
                        className="sm:col-span-4"
                        {...form.register(`mixedShelfLife.${index}.notes`)}
                      />
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="light"
                  shape="compact"
                  size="compact"
                  onClick={() =>
                    mixedShelfLifeFields.append({
                      condition: "",
                      days: 28,
                      citation: "",
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add storage limit</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Per-vial reconstitution pages */}
          <Card>
            <CardHeader>
              <CardTitle>Per-vial reconstitution pages</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-[13px] leading-[1.5] text-muted-foreground">
                One entry per vial size. A page goes live only when its status is
                published and its notes reach at least 200 words (the checklist
                counts them). Unfinished entries stay off the site.
              </p>
              {perVialFields.fields.map((item, index) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border bg-paper/45 p-3.5 space-y-2.5"
                >
                  <ArrayItemHeader
                    index={index}
                    total={perVialFields.fields.length}
                    label="Vial page"
                    onMoveUp={() => perVialFields.move(index, index - 1)}
                    onMoveDown={() => perVialFields.move(index, index + 1)}
                    onRemove={() => perVialFields.remove(index)}
                  />
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    <Input
                      compact
                      type="number"
                      step="any"
                      min={0}
                      aria-label={`Vial page ${index + 1} vial size in mg`}
                      placeholder="Vial (mg)"
                      {...form.register(`perVialNotes.${index}.vialMg`, {
                        valueAsNumber: true,
                      })}
                    />
                    <Input
                      compact
                      type="number"
                      step="any"
                      min={0}
                      aria-label={`Vial page ${index + 1} water in mL`}
                      placeholder="Water (mL)"
                      {...form.register(`perVialNotes.${index}.waterMl`, {
                        setValueAs: (v) => (v === "" || v == null ? undefined : Number(v)),
                      })}
                    />
                    <Input
                      compact
                      type="number"
                      step="any"
                      min={0}
                      aria-label={`Vial page ${index + 1} sample dose in mcg`}
                      placeholder="Sample dose (mcg)"
                      {...form.register(`perVialNotes.${index}.targetDoseMcg`, {
                        setValueAs: (v) => (v === "" || v == null ? undefined : Number(v)),
                      })}
                    />
                    <select
                      aria-label={`Vial page ${index + 1} syringe`}
                      className="h-9 rounded-md border border-input bg-background px-2 text-[13.5px]"
                      {...form.register(`perVialNotes.${index}.syringeType`, {
                        setValueAs: blankToUndefined,
                      })}
                    >
                      <option value="">Syringe: preset</option>
                      {SYRINGE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`Vial page ${index + 1} status`}
                      className="h-9 rounded-md border border-input bg-background px-2 text-[13.5px]"
                      {...form.register(`perVialNotes.${index}.status`)}
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                    </select>
                  </div>
                  <Textarea
                    rows={2}
                    maxLength={320}
                    aria-label={`Vial page ${index + 1} meta description`}
                    placeholder="Meta description (required to publish)"
                    {...form.register(`perVialNotes.${index}.metaDescription`)}
                  />
                  <FormField
                    control={form.control}
                    name={`perVialNotes.${index}.notes`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes for this vial size (Markdown)</FormLabel>
                        <MarkdownEditor
                          id={`peptide-per-vial-notes-${index}`}
                          value={field.value}
                          onChange={field.onChange}
                          autoLinks={autoLinks}
                          ariaLabel={`Vial page ${index + 1} Markdown notes`}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              ))}
              <Button
                type="button"
                variant="light"
                shape="compact"
                size="compact"
                onClick={() =>
                  perVialFields.append({
                    vialMg: 5,
                    notes: "",
                    metaDescription: "",
                    status: "draft",
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add vial size</span>
              </Button>
            </CardContent>
          </Card>

          {/* Reference pickers: goals, studies, related, author, reviewer */}
          <Card>
            <CardHeader>
              <CardTitle>Linked goals, studies &amp; attribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="goals"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Goals</FormLabel>
                    <MultiReferencePicker
                      values={field.value}
                      onChange={field.onChange}
                      options={references.goals}
                      placeholder="Search goals..."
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
                      placeholder="Search studies by title, short name, or PMID..."
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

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
                      excludeId={id ?? undefined}
                      placeholder="Search related peptides..."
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
