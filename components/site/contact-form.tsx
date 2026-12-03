"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Flag,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  submitContactFormAction,
  type ContactActionFieldErrors,
} from "@/app/(site)/contact/actions";
import { TurnstileWidget } from "@/components/site/turnstile-widget";
import { LAST_PUBLIC_PATH_STORAGE_KEY } from "@/components/site/site-header";
import { useTurnstileField } from "@/components/site/use-turnstile-field";
import {
  contactSubmissionSchema,
  extractReferringPagePath,
  sanitizePageUrlInput,
} from "@/lib/schemas/forms";
import type { MessageKind } from "@/lib/schemas/common";
import { cn } from "@/lib/utils";

function resolveInitialKind(rawType: string | null): MessageKind {
  if (rawType === "error" || rawType === "error-report") {
    return "error-report";
  }
  return "contact";
}

function subscribeNoop(): () => void {
  return () => {};
}

function getClientReferrerPath(): string {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return "";
  }
  const fromDocReferrer = extractReferringPagePath(
    document.referrer,
    window.location.origin,
  );
  if (fromDocReferrer) {
    return fromDocReferrer;
  }
  try {
    const stored = window.sessionStorage.getItem(LAST_PUBLIC_PATH_STORAGE_KEY);
    return sanitizePageUrlInput(stored) ?? "";
  } catch {
    return "";
  }
}

function getServerReferrerPath(): string {
  return "";
}

/**
 * Contact & "Report an error" form.
 * Pre-fills kind and page URL from query params (`?type=error&page=...`) or
 * falls back to the same-origin referring page (`document.referrer`).
 * Validated with zod, checked via Cloudflare Turnstile + honeypot + hourly
 * MongoDB TTL rate limit, saved to `messages`, and emailed through Resend.
 */
export function ContactForm() {
  const searchParams = useSearchParams();
  const initialKind = resolveInitialKind(searchParams.get("type"));
  const queryPage = sanitizePageUrlInput(searchParams.get("page")) ?? "";
  const referrerPage = useSyncExternalStore(
    subscribeNoop,
    getClientReferrerPath,
    getServerReferrerPath,
  );
  const prefilledPage = queryPage || referrerPage;

  const [kind, setKind] = useState<MessageKind>(initialKind);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pageUrlDraft, setPageUrlDraft] = useState<string | null>(null);
  const [subjectDraft, setSubjectDraft] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [errors, setErrors] = useState<ContactActionFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<"idle" | "verifying" | "sending">(
    "idle",
  );
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const turnstile = useTurnstileField(false);

  const pageUrl = pageUrlDraft ?? prefilledPage;
  const defaultErrorSubject =
    kind === "error-report" && pageUrl.trim()
      ? `Error report: ${pageUrl.trim()}`
      : "";
  const subject = subjectDraft ?? defaultErrorSubject;

  function handleKindChange(nextKind: MessageKind) {
    setKind(nextKind);
    setSubmittedNotice(null);
    setFormError(null);
    if (nextKind === "error-report" && !subject.trim() && pageUrl.trim()) {
      setSubjectDraft(`Error report: ${pageUrl.trim()}`);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setSubmittedNotice(null);
    setFormError(null);

    const parsed = contactSubmissionSchema.safeParse({
      kind,
      name,
      email,
      pageUrl,
      subject,
      body,
      website: honeypot,
      turnstileToken: turnstile.token,
    });

    if (!parsed.success) {
      const nextErrors: ContactActionFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (
          (key === "email" ||
            key === "body" ||
            key === "name" ||
            key === "subject" ||
            key === "pageUrl") &&
          !nextErrors[key]
        ) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      let verifiedToken = turnstile.token;
      if (honeypot.trim().length === 0 && !verifiedToken) {
        setSubmitPhase("verifying");
        verifiedToken = await turnstile.ensureToken(10_000);
      }

      setSubmitPhase("sending");
      const result = await submitContactFormAction({
        kind,
        name: name.trim() || undefined,
        email: email.trim(),
        pageUrl: pageUrl.trim() || undefined,
        subject: subject.trim() || undefined,
        body: body.trim(),
        website: honeypot,
        turnstileToken: verifiedToken,
      });

      if (!result.ok) {
        if (result.fieldErrors) {
          setErrors(result.fieldErrors);
        }
        setFormError(result.error);
        turnstile.reset();
        return;
      }

      setSubmittedNotice(result.message);
      setBody("");
      setSubjectDraft(
        kind === "error-report" && pageUrl.trim()
          ? `Error report: ${pageUrl.trim()}`
          : "",
      );
      turnstile.reset();
    } catch {
      setFormError("Could not send your message right now. Please try again.");
      turnstile.reset();
    } finally {
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  }

  const isErrorReport = kind === "error-report";
  const submitLabel =
    submitPhase === "verifying"
      ? "Verifying…"
      : submitPhase === "sending"
        ? "Sending…"
        : isErrorReport
          ? "Send error report"
          : "Send message";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="contact-form"
      className="card-surface p-5 sm:p-7 space-y-6"
    >
      <fieldset className="space-y-2.5">
        <legend className="font-mono text-[12px] font-medium uppercase tracking-[0.12em] text-eyebrow">
          Reason for writing
        </legend>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            role="radio"
            aria-checked={!isErrorReport}
            onClick={() => handleKindChange("contact")}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-colors",
              !isErrorReport
                ? "border-primary bg-secondary text-ink"
                : "border-border bg-paper-2 text-ink-2 hover:bg-card",
            )}
          >
            <Mail
              className={cn(
                "mt-0.5 h-4.5 w-4.5 shrink-0",
                !isErrorReport ? "text-primary" : "text-eyebrow",
              )}
              aria-hidden="true"
            />
            <div>
              <span className="block text-[15px] font-medium text-ink">
                General enquiry
              </span>
              <span className="mt-0.5 block text-[13px] leading-[1.45] text-eyebrow">
                Editorial feedback, clinician review, or privacy requests.
              </span>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={isErrorReport}
            onClick={() => handleKindChange("error-report")}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-colors",
              isErrorReport
                ? "border-primary bg-secondary text-ink"
                : "border-border bg-paper-2 text-ink-2 hover:bg-card",
            )}
          >
            <Flag
              className={cn(
                "mt-0.5 h-4.5 w-4.5 shrink-0",
                isErrorReport ? "text-primary" : "text-eyebrow",
              )}
              aria-hidden="true"
            />
            <div>
              <span className="block text-[15px] font-medium text-ink">
                Report an error
              </span>
              <span className="mt-0.5 block text-[13px] leading-[1.45] text-eyebrow">
                Flag a broken citation, typo, or outdated legal status.
              </span>
            </div>
          </button>
        </div>
      </fieldset>

      {isErrorReport || pageUrl.length > 0 ? (
        <div className="space-y-1.5">
          <label
            htmlFor="contact-page-url"
            className="block text-[14.5px] font-medium text-ink"
          >
            Page URL{" "}
            <span className="font-normal text-eyebrow">(optional)</span>
          </label>
          <input
            id="contact-page-url"
            name="pageUrl"
            type="text"
            value={pageUrl}
            onFocus={turnstile.activate}
            onChange={(event) => setPageUrlDraft(event.target.value)}
            placeholder="/peptides/semaglutide"
            aria-invalid={Boolean(errors.pageUrl)}
            aria-describedby={
              errors.pageUrl ? "contact-page-url-error" : undefined
            }
            className="h-[44px] w-full rounded-xl border border-input bg-paper-2 px-3.5 font-mono text-[14px] text-ink placeholder:text-eyebrow/75"
          />
          {errors.pageUrl ? (
            <p
              id="contact-page-url-error"
              role="alert"
              className="text-[13px] text-destructive"
            >
              {errors.pageUrl}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="contact-name"
            className="block text-[14.5px] font-medium text-ink"
          >
            Name <span className="font-normal text-eyebrow">(optional)</span>
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onFocus={turnstile.activate}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            aria-invalid={Boolean(errors.name)}
            className="h-[44px] w-full rounded-xl border border-input bg-paper-2 px-3.5 text-[15px] text-ink placeholder:text-eyebrow/75"
          />
          {errors.name ? (
            <p role="alert" className="text-[13px] text-destructive">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="contact-email"
            className="block text-[14.5px] font-medium text-ink"
          >
            Email address <span className="text-destructive">*</span>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onFocus={turnstile.activate}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "contact-email-error" : undefined}
            className="h-[44px] w-full rounded-xl border border-input bg-paper-2 px-3.5 text-[15px] text-ink placeholder:text-eyebrow/75"
          />
          {errors.email ? (
            <p
              id="contact-email-error"
              role="alert"
              className="text-[13px] text-destructive"
            >
              {errors.email}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="contact-subject"
          className="block text-[14.5px] font-medium text-ink"
        >
          Subject <span className="font-normal text-eyebrow">(optional)</span>
        </label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          value={subject}
          onFocus={turnstile.activate}
          onChange={(event) => setSubjectDraft(event.target.value)}
          placeholder={
            isErrorReport
              ? "Brief summary of the error"
              : "What are you writing about?"
          }
          aria-invalid={Boolean(errors.subject)}
          className="h-[44px] w-full rounded-xl border border-input bg-paper-2 px-3.5 text-[15px] text-ink placeholder:text-eyebrow/75"
        />
        {errors.subject ? (
          <p role="alert" className="text-[13px] text-destructive">
            {errors.subject}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="contact-body"
            className="block text-[14.5px] font-medium text-ink"
          >
            {isErrorReport ? "What needs correcting?" : "Message"}{" "}
            <span className="text-destructive">*</span>
          </label>
          <span className="font-mono text-[12px] text-eyebrow tabular-nums">
            {body.trim().length} / 5,000
          </span>
        </div>
        <textarea
          id="contact-body"
          name="body"
          rows={6}
          required
          value={body}
          onFocus={turnstile.activate}
          onChange={(event) => setBody(event.target.value)}
          placeholder={
            isErrorReport
              ? "Include the section, what looks wrong, and a primary source (PMID, DOI, or official notice URL) if you have one."
              : "Write your message here (at least 10 characters)."
          }
          aria-invalid={Boolean(errors.body)}
          aria-describedby={errors.body ? "contact-body-error" : undefined}
          className="w-full rounded-xl border border-input bg-paper-2 px-3.5 py-3 text-[15px] leading-[1.55] text-ink placeholder:text-eyebrow/75"
        />
        {errors.body ? (
          <p
            id="contact-body-error"
            role="alert"
            className="text-[13px] text-destructive"
          >
            {errors.body}
          </p>
        ) : null}
      </div>

      {/* Honeypot field kept invisible to human visitors and screen readers */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      <TurnstileWidget
        enabled={turnstile.enabled}
        resetKey={turnstile.resetKey}
        onTokenChange={turnstile.handleTokenChange}
        onStatusChange={turnstile.handleStatusChange}
      />

      <div className="rounded-xl border border-border-subtle bg-paper-2 px-4 py-3 text-[13px] leading-[1.55] text-eyebrow">
        <p className="flex items-start gap-2">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span>
            Protected against spam by Cloudflare Turnstile and hourly rate
            limiting. Submitted messages are automatically deleted after 180
            days. Read our{" "}
            <Link
              href="/privacy"
              className="text-primary underline underline-offset-2 hover:text-primary-hover"
            >
              privacy policy
            </Link>
            .
          </span>
        </p>
      </div>

      {formError ? (
        <div
          role="alert"
          data-testid="contact-form-error"
          className="flex items-start gap-2.5 rounded-xl border border-status-restricted-border bg-status-restricted-bg px-4 py-3 text-[14px] text-status-restricted-fg"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {submittedNotice ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="contact-form-status"
          className="flex items-start gap-2.5 rounded-xl border border-status-approved-border bg-status-approved-bg px-4 py-3 text-[14px] text-status-approved-fg"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{submittedNotice}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn btn-dark disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          {submitLabel}
        </button>
        <p className="text-[12.5px] text-eyebrow">
          Do not include personal medical records or urgent health questions.
        </p>
      </div>
    </form>
  );
}
