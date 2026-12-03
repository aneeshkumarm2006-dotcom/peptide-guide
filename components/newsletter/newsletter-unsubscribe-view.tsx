"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, MailX } from "lucide-react";
import {
  inspectUnsubscribeTokenAction,
  unsubscribeNewsletterAction,
} from "@/app/newsletter/actions";

type UnsubscribeUiState = "checking" | "confirm" | "unsubscribed" | "invalid";

function resolveStaticState(statusParam: string | null): UnsubscribeUiState {
  if (statusParam === "unsubscribed") return "unsubscribed";
  return "invalid";
}

/**
 * Signed one-click unsubscribe view under `app/newsletter/confirm/unsubscribe/`.
 * Verifies the HMAC-signed token server-side before allowing confirmation and
 * updates both MongoDB `subscribers` and the Resend Audience.
 */
export function NewsletterUnsubscribeView() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const tokenParam = searchParams.get("token")?.trim() ?? "";

  const [resolved, setResolved] = useState<{
    token: string;
    state: UnsubscribeUiState;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!tokenParam) return;

    let active = true;
    void inspectUnsubscribeTokenAction(tokenParam)
      .then((res) => {
        if (!active) return;
        setResolved({ token: tokenParam, state: res.state });
      })
      .catch(() => {
        if (!active) return;
        setResolved({ token: tokenParam, state: "invalid" });
      });

    return () => {
      active = false;
    };
  }, [tokenParam]);

  const tokenState: UnsubscribeUiState = tokenParam
    ? resolved?.token === tokenParam
      ? resolved.state
      : "checking"
    : resolveStaticState(statusParam);

  async function handleConfirmUnsubscribe() {
    if (!tokenParam || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await unsubscribeNewsletterAction(tokenParam);
      setResolved({ token: tokenParam, state: res.state });
    } catch {
      setResolved({ token: tokenParam, state: "invalid" });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (tokenState === "checking") {
    return (
      <section
        data-testid="newsletter-unsubscribe-state"
        data-state="checking"
        className="card-surface max-w-2xl p-6 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <Loader2
            className="h-5 w-5 animate-spin text-primary"
            aria-hidden="true"
          />
          <p className="text-[15.5px] text-ink">
            Checking your unsubscribe link…
          </p>
        </div>
      </section>
    );
  }

  if (tokenState === "invalid") {
    return (
      <section
        data-testid="newsletter-unsubscribe-state"
        data-state="invalid"
        className="card-surface max-w-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-status-research-border bg-status-research-bg text-status-research-fg">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-[26px] font-normal leading-[1.2] text-ink">
              This unsubscribe link is invalid
            </h2>
            <p className="text-[15.5px] leading-[1.62] text-body">
              Use the signed unsubscribe link at the bottom of your most recent
              monthly brief email, or ask us to remove your address through the
              contact page.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/contact" className="btn btn-dark btn-sm">
            Request manual removal
          </Link>
          <Link href="/" className="btn btn-light btn-sm">
            Back to home
          </Link>
        </div>
      </section>
    );
  }

  if (tokenState === "unsubscribed") {
    return (
      <section
        data-testid="newsletter-unsubscribe-state"
        data-state="unsubscribed"
        className="card-surface max-w-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-status-approved-border bg-status-approved-bg text-status-approved-fg">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-[26px] font-normal leading-[1.2] text-ink">
              You have been unsubscribed
            </h2>
            <p className="text-[15.5px] leading-[1.62] text-body">
              Your email address will not receive future issues of the My
              Peptide Guide monthly brief. You can still read all updates any
              time on the site without subscribing.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/" className="btn btn-dark btn-sm">
            Return to home
          </Link>
          <Link href="/privacy" className="btn btn-light btn-sm">
            Privacy policy
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="newsletter-unsubscribe-state"
      data-state="confirm"
      className="card-surface max-w-2xl p-6 sm:p-8 space-y-5"
    >
      <div className="flex items-start gap-3.5">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-paper-2 text-ink">
          <MailX className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="font-serif text-[26px] font-normal leading-[1.2] text-ink">
            Stop receiving the monthly brief
          </h2>
          <p className="text-[15.5px] leading-[1.62] text-body">
            Select below to confirm that you want to unsubscribe from the My
            Peptide Guide monthly email brief. You will not receive further
            emails once confirmed.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleConfirmUnsubscribe}
          className="btn btn-dark btn-sm disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          {isSubmitting ? "Unsubscribing…" : "Confirm unsubscribe"}
        </button>
        <Link href="/news" className="btn btn-light btn-sm">
          Keep reading updates
        </Link>
      </div>
    </section>
  );
}
