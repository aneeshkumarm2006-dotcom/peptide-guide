"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import {
  deleteAdminDocumentAction,
  saveAdminDocumentAction,
  type AdminMutationResult,
} from "@/app/(admin)/admin/content-actions";
import {
  EditorPageLayout,
  SimpleSavePanel,
} from "@/components/admin/editor-shell";
import {
  createZodFormResolver,
  slugifyTitle,
} from "@/components/admin/form-helpers";
import { MultiReferencePicker } from "@/components/admin/reference-picker";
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
import type { AdminReferenceBundle } from "@/lib/admin/queries";
import { STUDY_TYPES, studySchema, type StudyType } from "@/lib/schemas/index";

interface StudyFormValues {
  title: string;
  slug: string;
  shortName: string;
  authors: string;
  journal: string;
  year: number;
  type: StudyType;
  sampleSize: string;
  finding: string;
  pmid: string | null;
  doi: string | null;
  url: string;
  peptides: string[];
  sample: boolean;
}

export interface StudyFormProps {
  id: string | null;
  initialData: Partial<StudyFormValues> & { updatedAt?: string };
  references: AdminReferenceBundle;
  initialNotice?: string | null;
}

export function StudyForm({
  id,
  initialData,
  references,
  initialNotice,
}: StudyFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<StudyFormValues>({
    resolver: createZodFormResolver<StudyFormValues>(studySchema),
    defaultValues: {
      title: initialData.title ?? "",
      slug: initialData.slug ?? "",
      shortName: initialData.shortName ?? "",
      authors: initialData.authors ?? "",
      journal: initialData.journal ?? "",
      year: initialData.year ?? new Date().getUTCFullYear(),
      type: initialData.type ?? "RCT",
      sampleSize: initialData.sampleSize ?? "",
      finding: initialData.finding ?? "",
      pmid: initialData.pmid ?? "",
      doi: initialData.doi ?? "",
      url: initialData.url ?? "",
      peptides: initialData.peptides ?? [],
      sample: initialData.sample ?? false,
    },
  });

  const handleSave = () => {
    void form.handleSubmit((values) => {
      setFeedback(null);
      startTransition(async () => {
        const res = await saveAdminDocumentAction({
          section: "studies",
          id,
          data: {
            ...values,
            year: Number(values.year),
            pmid: values.pmid?.trim() || null,
            doi: values.doi?.trim() || null,
          },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/studies/${res.id}?notice=${encodeURIComponent(res.message)}`,
            );
          } else {
            router.refresh();
          }
        }
      });
    })();
  };

  const handleDelete = () => {
    if (!id) return;
    startTransition(async () => {
      const res = await deleteAdminDocumentAction({ section: "studies", id });
      if (res.ok) router.push("/admin/studies");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/studies"
          backLabel="Studies"
          title={id ? "Edit study citation" : "New study citation"}
          subtitle="Verified PubMed (PMID) or Crossref (DOI) study record referenced by peptides and posts."
          feedback={feedback}
          sidebar={
            <SimpleSavePanel
              isNew={!id}
              isSubmitting={isPending}
              updatedAt={initialData.updatedAt}
              onSave={handleSave}
              onDelete={id ? handleDelete : undefined}
              note="Saving revalidates the studies cache and every linked peptide page."
            />
          }
        >
          <Card>
            <CardHeader>
              <CardTitle>Bibliographic metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Verbatim study title</FormLabel>
                    <FormControl>
                      <Input
                        compact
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                  name="shortName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Short trial name</FormLabel>
                      <FormControl>
                        <Input compact placeholder="e.g. STEP 1" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="year"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Year</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          type="number"
                          min={1900}
                          max={2100}
                          value={field.value}
                          onChange={(e) =>
                            field.onChange(
                              Number.parseInt(e.target.value, 10) || 2026,
                            )
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="authors"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Authors</FormLabel>
                      <FormControl>
                        <Input compact placeholder="Wilding JPH et al." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="journal"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Journal</FormLabel>
                      <FormControl>
                        <Input compact placeholder="N Engl J Med" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Study design</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink"
                        >
                          {STUDY_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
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
                  name="sampleSize"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Sample size</FormLabel>
                      <FormControl>
                        <Input compact placeholder="e.g. n = 1,961 adults" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="finding"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Primary finding</FormLabel>
                    <FormControl>
                      <Textarea rows={3} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="pmid"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>PMID</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          className="font-mono text-[13px]"
                          placeholder="33567185"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="doi"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>DOI</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          className="font-mono text-[13px]"
                          placeholder="10.1056/NEJMoa2032183"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="url"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Source URL</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          className="font-mono text-[13px]"
                          placeholder="https://pubmed.ncbi.nlm.nih.gov/..."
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
                name="peptides"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Linked peptides</FormLabel>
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
            </CardContent>
          </Card>
        </EditorPageLayout>
      </form>
    </Form>
  );
}
