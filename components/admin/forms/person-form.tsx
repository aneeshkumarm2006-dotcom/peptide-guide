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
import { EditorPageLayout } from "@/components/admin/editor-shell";
import {
  createZodFormResolver,
  slugifyTitle,
} from "@/components/admin/form-helpers";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { PublishPanel } from "@/components/admin/publish-panel";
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
import { personToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import type { AdminUploadConfig } from "@/lib/admin/upload-config";
import {
  PERSON_ROLES,
  personSchema,
  type ContentStatus,
  type ImageAsset,
  type PersonRole,
} from "@/lib/schemas/index";

interface PersonFormValues {
  name: string;
  slug: string;
  role: PersonRole;
  credentials: string;
  jobTitle: string;
  licenceNumber: string;
  licenceLookupUrl: string;
  bio: string;
  photo: ImageAsset | null;
  conflicts: string;
  status: ContentStatus;
  sample: boolean;
}

export interface PersonFormProps {
  id: string | null;
  initialData: Partial<PersonFormValues> & { updatedAt?: string };
  uploadConfig: AdminUploadConfig;
  initialNotice?: string | null;
}

export function PersonForm({
  id,
  initialData,
  uploadConfig,
  initialNotice,
}: PersonFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<PersonFormValues>({
    resolver: createZodFormResolver<PersonFormValues>(personSchema),
    defaultValues: {
      name: initialData.name ?? "",
      slug: initialData.slug ?? "",
      role: initialData.role ?? "author",
      credentials: initialData.credentials ?? "",
      jobTitle: initialData.jobTitle ?? "",
      licenceNumber: initialData.licenceNumber ?? "",
      licenceLookupUrl: initialData.licenceLookupUrl ?? "",
      bio: initialData.bio ?? "",
      photo: initialData.photo ?? null,
      conflicts: initialData.conflicts ?? "None declared.",
      status: initialData.status ?? "draft",
      sample: initialData.sample ?? false,
    },
  });

  const watched = useWatch({ control: form.control });

  const checklist = useMemo(
    () =>
      runPrePublishChecklist(
        personToChecklistInput({
          name: watched.name,
          role: watched.role,
          credentials: watched.credentials,
          jobTitle: watched.jobTitle,
          bio: watched.bio,
          conflicts: watched.conflicts,
          licenceLookupUrl: watched.licenceLookupUrl || undefined,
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
          section: "people",
          id,
          data: { ...values, status: targetStatus },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/people/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
        section: "people",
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
      const res = await deleteAdminDocumentAction({ section: "people", id });
      if (res.ok) router.push("/admin/people");
      else setFeedback(res);
    });
  };

  const publicHref = watched.slug
    ? watched.role === "author"
      ? `/authors/${watched.slug}`
      : `/reviewers/${watched.slug}`
    : undefined;

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/people"
          backLabel="People"
          title={id ? "Edit person" : "New author or medical reviewer"}
          subtitle="Real authors and contracted medical reviewers only (Decision D2: never invent a reviewer)."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref={publicHref}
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
              <CardTitle>Profile details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Full name</FormLabel>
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
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Role</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink"
                        >
                          {PERSON_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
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
                  name="credentials"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Credentials (required for published reviewers)</FormLabel>
                      <FormControl>
                        <Input compact placeholder="e.g. PharmD, MD, NP" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="jobTitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job title</FormLabel>
                      <FormControl>
                        <Input compact placeholder="e.g. Clinical pharmacist" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="licenceNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Licence number</FormLabel>
                      <FormControl>
                        <Input compact className="font-mono text-[13px]" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="licenceLookupUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Official licence lookup URL</FormLabel>
                      <FormControl>
                        <Input compact className="font-mono text-[13px]" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="bio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Biography</FormLabel>
                    <FormControl>
                      <Textarea rows={4} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="conflicts"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Conflicts of interest</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="photo"
                render={({ field, fieldState }) => (
                  <ImageUploadField
                    label="Portrait photo (optional)"
                    value={field.value}
                    onChange={field.onChange}
                    uploadConfig={uploadConfig}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </CardContent>
          </Card>
        </EditorPageLayout>
      </form>
    </Form>
  );
}
