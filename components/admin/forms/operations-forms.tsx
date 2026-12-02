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
import {
  EditorPageLayout,
  SimpleSavePanel,
} from "@/components/admin/editor-shell";
import {
  createZodFormResolver,
  slugifyTitle,
} from "@/components/admin/form-helpers";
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
import { correctionToChecklistInput } from "@/lib/admin/checklist-mappers";
import { runPrePublishChecklist } from "@/lib/admin/pre-publish";
import {
  MESSAGE_KINDS,
  MESSAGE_STATUSES,
  REDIRECT_CODES,
  SUBSCRIBER_STATUSES,
  correctionSchema,
  messageSchema,
  redirectSchema,
  subscriberSchema,
  type ContentStatus,
  type MessageKind,
  type MessageStatus,
  type RedirectCode,
  type SubscriberStatus,
} from "@/lib/schemas/index";

/* ----------------------------- CorrectionForm ----------------------------- */

interface CorrectionFormValues {
  slug: string;
  page: string;
  pageTitle: string;
  date: string;
  summary: string;
  status: ContentStatus;
  sample: boolean;
}

export function CorrectionForm({
  id,
  initialData,
  initialNotice,
}: {
  id: string | null;
  initialData: Partial<CorrectionFormValues> & { updatedAt?: string };
  initialNotice?: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<CorrectionFormValues>({
    resolver: createZodFormResolver<CorrectionFormValues>(correctionSchema),
    defaultValues: {
      slug: initialData.slug ?? "",
      page: initialData.page ?? "/",
      pageTitle: initialData.pageTitle ?? "",
      date: initialData.date ?? new Date().toISOString().slice(0, 10),
      summary: initialData.summary ?? "",
      status: initialData.status ?? "draft",
      sample: initialData.sample ?? false,
    },
  });

  const watched = useWatch({ control: form.control });

  const checklist = useMemo(
    () =>
      runPrePublishChecklist(
        correctionToChecklistInput({
          page: watched.page,
          pageTitle: watched.pageTitle,
          summary: watched.summary,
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
          section: "corrections",
          id,
          data: { ...values, status: targetStatus },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/corrections/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
    startTransition(async () => {
      const res = await setPublishStatusAction({
        section: "corrections",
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
        section: "corrections",
        id,
      });
      if (res.ok) router.push("/admin/corrections");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/corrections"
          backLabel="Corrections"
          title={id ? "Edit correction" : "New correction"}
          subtitle="Public correction log entry displayed on /corrections."
          feedback={feedback}
          sidebar={
            <PublishPanel
              status={watched.status ?? "draft"}
              isNew={!id}
              isSubmitting={isPending}
              checklist={checklist}
              publicHref="/corrections"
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
              <CardTitle>Correction details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="page"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Affected page path</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="/peptides/semaglutide"
                          className="font-mono text-[13px]"
                          {...field}
                          onChange={(e) => {
                            field.onChange(e);
                            if (!slugTouched) {
                              const datePrefix =
                                form.getValues("date") ||
                                new Date().toISOString().slice(0, 10);
                              form.setValue(
                                "slug",
                                slugifyTitle(`${datePrefix}-${e.target.value}`),
                              );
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
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Correction date</FormLabel>
                      <FormControl>
                        <Input compact type="date" {...field} />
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
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="pageTitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Page title (optional)</FormLabel>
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
                name="summary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>What was corrected</FormLabel>
                    <FormControl>
                      <Textarea rows={4} {...field} />
                    </FormControl>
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

/* ------------------------------ RedirectForm ------------------------------ */

interface RedirectFormValues {
  from: string;
  to: string;
  code: RedirectCode;
  note: string;
  sample: boolean;
}

export function RedirectForm({
  id,
  initialData,
  initialNotice,
}: {
  id: string | null;
  initialData: Partial<RedirectFormValues> & { updatedAt?: string };
  initialNotice?: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<RedirectFormValues>({
    resolver: createZodFormResolver<RedirectFormValues>(redirectSchema),
    defaultValues: {
      from: initialData.from ?? "/",
      to: initialData.to ?? "/",
      code: initialData.code ?? 301,
      note: initialData.note ?? "",
      sample: initialData.sample ?? false,
    },
  });

  const handleSave = () => {
    void form.handleSubmit((values) => {
      setFeedback(null);
      startTransition(async () => {
        const res = await saveAdminDocumentAction({
          section: "redirects",
          id,
          data: { ...values, code: Number(values.code) as RedirectCode },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/redirects/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
      const res = await deleteAdminDocumentAction({ section: "redirects", id });
      if (res.ok) router.push("/admin/redirects");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/redirects"
          backLabel="Redirects"
          title={id ? "Edit redirect" : "New redirect"}
          subtitle="Served from cached proxy.ts redirects without per-request DB queries."
          feedback={feedback}
          sidebar={
            <SimpleSavePanel
              isNew={!id}
              isSubmitting={isPending}
              updatedAt={initialData.updatedAt}
              onSave={handleSave}
              onDelete={id ? handleDelete : undefined}
              note="Active immediately. Saving clears the proxy redirect cache and revalidates tag 'redirects'."
            />
          }
        >
          <Card>
            <CardHeader>
              <CardTitle>Redirect rule</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="from"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>From path</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="/old-path"
                          className="font-mono text-[13px]"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Must start with &quot;/&quot;. Trailing slashes are normalized.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="to"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>To path</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="/new-path"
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
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>HTTP status code</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) =>
                            field.onChange(
                              Number.parseInt(e.target.value, 10) as RedirectCode,
                            )
                          }
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 font-mono text-[13.5px] text-ink"
                        >
                          {REDIRECT_CODES.map((c) => (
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

                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Note (optional)</FormLabel>
                      <FormControl>
                        <Input
                          compact
                          placeholder="Reason for redirect"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>
        </EditorPageLayout>
      </form>
    </Form>
  );
}

/* ------------------------------ MessageForm ------------------------------- */

interface MessageFormValues {
  kind: MessageKind;
  name: string;
  email: string;
  pageUrl: string;
  subject: string;
  body: string;
  status: MessageStatus;
  ipHash: string;
}

export function MessageForm({
  id,
  initialData,
  initialNotice,
}: {
  id: string | null;
  initialData: Partial<MessageFormValues> & {
    updatedAt?: string;
    createdAt?: string;
  };
  initialNotice?: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  const form = useForm<MessageFormValues>({
    resolver: createZodFormResolver<MessageFormValues>(messageSchema),
    defaultValues: {
      kind: initialData.kind ?? "contact",
      name: initialData.name ?? "",
      email: initialData.email ?? "",
      pageUrl: initialData.pageUrl ?? "",
      subject: initialData.subject ?? "",
      body: initialData.body ?? "",
      status: initialData.status ?? "new",
      ipHash: initialData.ipHash ?? "",
    },
  });

  const handleSave = () => {
    void form.handleSubmit((values) => {
      setFeedback(null);
      startTransition(async () => {
        const res = await saveAdminDocumentAction({
          section: "messages",
          id,
          data: values,
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/messages/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
      const res = await deleteAdminDocumentAction({ section: "messages", id });
      if (res.ok) router.push("/admin/messages");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/messages"
          backLabel="Messages"
          title={id ? "Message details" : "New message"}
          subtitle="Contact messages and error reports expire automatically after 180 days."
          feedback={feedback}
          sidebar={
            <SimpleSavePanel
              isNew={!id}
              isSubmitting={isPending}
              updatedAt={initialData.updatedAt}
              saveLabel="Update message"
              onSave={handleSave}
              onDelete={id ? handleDelete : undefined}
            />
          }
        >
          <Card>
            <CardHeader>
              <CardTitle>Submission</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="kind"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Kind</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink"
                        >
                          {MESSAGE_KINDS.map((k) => (
                            <option key={k} value={k}>
                              {k === "error-report" ? "Error report" : "Contact"}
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
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Triage status</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink"
                        >
                          {MESSAGE_STATUSES.map((st) => (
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
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input compact {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Email</FormLabel>
                      <FormControl>
                        <Input compact type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subject</FormLabel>
                      <FormControl>
                        <Input compact {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="pageUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Page URL (for error reports)</FormLabel>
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

              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Message body</FormLabel>
                    <FormControl>
                      <Textarea rows={6} {...field} />
                    </FormControl>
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

/* ----------------------------- SubscriberForm ----------------------------- */

interface SubscriberFormValues {
  email: string;
  status: SubscriberStatus;
  sourcePage: string;
  confirmToken: string | null;
  unsubscribeToken: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
}

export function SubscriberForm({
  id,
  initialData,
  initialNotice,
}: {
  id: string | null;
  initialData: Partial<SubscriberFormValues> & { updatedAt?: string };
  initialNotice?: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<AdminMutationResult | null>(
    initialNotice ? { ok: true, id: id ?? "", message: initialNotice } : null,
  );

  // Provide a deterministic placeholder token only for client form validation on new records;
  // server action generates a cryptographically random token when creating.
  const form = useForm<SubscriberFormValues>({
    resolver: createZodFormResolver<SubscriberFormValues>(subscriberSchema),
    defaultValues: {
      email: initialData.email ?? "",
      status: initialData.status ?? "confirmed",
      sourcePage: initialData.sourcePage ?? "/admin",
      confirmToken: initialData.confirmToken ?? null,
      unsubscribeToken:
        initialData.unsubscribeToken ?? "000000000000000000000000",
      confirmedAt: initialData.confirmedAt ?? null,
      unsubscribedAt: initialData.unsubscribedAt ?? null,
    },
  });

  const handleSave = () => {
    void form.handleSubmit((values) => {
      setFeedback(null);
      startTransition(async () => {
        const res = await saveAdminDocumentAction({
          section: "subscribers",
          id,
          data: {
            ...values,
            unsubscribeToken: id ? values.unsubscribeToken : undefined,
          },
        });
        setFeedback(res);
        if (res.ok) {
          if (!id) {
            router.replace(
              `/admin/subscribers/${res.id}?notice=${encodeURIComponent(res.message)}`,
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
      const res = await deleteAdminDocumentAction({
        section: "subscribers",
        id,
      });
      if (res.ok) router.push("/admin/subscribers");
      else setFeedback(res);
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EditorPageLayout
          backHref="/admin/subscribers"
          backLabel="Subscribers"
          title={id ? "Edit subscriber" : "New subscriber"}
          subtitle="Monthly newsletter subscriber record."
          feedback={feedback}
          sidebar={
            <SimpleSavePanel
              isNew={!id}
              isSubmitting={isPending}
              updatedAt={initialData.updatedAt}
              onSave={handleSave}
              onDelete={id ? handleDelete : undefined}
            />
          }
        >
          <Card>
            <CardHeader>
              <CardTitle>Subscriber details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Email</FormLabel>
                      <FormControl>
                        <Input compact type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Status</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={field.onChange}
                          className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[14px] text-ink"
                        >
                          {SUBSCRIBER_STATUSES.map((st) => (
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
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="sourcePage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Source page</FormLabel>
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

                <FormField
                  control={form.control}
                  name="confirmedAt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirmed date</FormLabel>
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

                <FormField
                  control={form.control}
                  name="unsubscribedAt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unsubscribed date</FormLabel>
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
        </EditorPageLayout>
      </form>
    </Form>
  );
}
