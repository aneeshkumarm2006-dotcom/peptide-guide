"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
} from "lucide-react";
import { confirmNewsletterAction } from "@/app/newsletter/actions";
import { writeBrowserNewsletterCookie } from "@/lib/newsletter/cookie";

type ConfirmUiState =
  | "confirming"
  | "confirmed"
  | "already-confirmed"
  | "expired"
  | "pending";

function resolveStaticConfirmState(statusParam: string | null): ConfirmUiState {
  if (statusParam === "confirmed") return "confirmed";
  if (statusParam === "already-confirmed") return "already-confirmed";
  if (statusParam === "expired" || statusParam === "invalid") return "expired";
  return "pending";
}

/**
 * Double opt-in confirmation view under `app/newsletter/confirm/`.
 * Validates and consumes single-use 48-hour confirmation tokens via Server Action,
 * syncs the subscriber to the Resend Audience, and records the `mpg_nl=subscribed` cookie.
 */
export function NewsletterConfirmView() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const tokenParam = searchParams.get("token")?.trim() ?? "";

  const [tokenOutcome, setTokenOutcome] = useState<
    "confirming" | "confirmed" | "expired"
  >("confirming");
  const processedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!tokenParam) return;
    if (processedTokenRef.current === tokenParam) return;
    processedTokenRef.current = tokenParam;

    let active = true;
    void confirmNewsletterAction(tokenParam)
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          writeBrowserNewsletterCookie("subscribed");
          setTokenOutcome("confirmed");
        } else {
          setTokenOutcome("expired");
        }
      })
      .catch(() => {
        if (!active) return;
        setTokenOutcome("expired");
      });

    return () => {
      active = false;
    };
  }, [tokenParam]);

  const state: ConfirmUiState = tokenParam
    ? tokenOutcome
    : resolveStaticConfirmState(statusParam);

  if (state === "confirming") {
    return (
      <section
        data-testid="newsletter-confirm-state"
        data-state="confirming"
        className="card-surface max-w-2xl p-6 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <Loader2
            className="h-5 w-5 animate-spin text-primary"
            aria-hidden="true"
          />
          <p className="text-[15.5px] text-ink">
            Confirming your subscription…
          </p>
        </div>
      </section>
    );
  }

  if (state === "confirmed") {
    return (
      <section
        data-testid="newsletter-confirm-state"
        data-state="confirmed"
        className="card-surface max-w-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-status-approved-border bg-status-approved-bg text-status-approved-fg">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-[26px] font-normal leading-[1.2] text-ink">
              You are subscribed to the monthly brief
            </h2>
            <p className="text-[15.5px] leading-[1.62] text-body">
              One clear email a month: legal-status changes, primary regulatory
              notices, and summaries of major human trials. No ads, no sellers,
              and a signed one-click unsubscribe link in every issue.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/news" className="btn btn-dark btn-sm">
            Read latest updates
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/tools/legal-status" className="btn btn-light btn-sm">
            Legal-status tracker
          </Link>
          <Link href="/peptides" className="btn btn-light btn-sm">
            Browse peptides
          </Link>
        </div>
      </section>
    );
  }

  if (state === "already-confirmed") {
    return (
      <section
        data-testid="newsletter-confirm-state"
        data-state="already-confirmed"
        className="card-surface max-w-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-status-compoundable-border bg-status-compoundable-bg text-status-compoundable-fg">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-[26px] font-normal leading-[1.2] text-ink">
              Your email is already confirmed
            </h2>
            <p className="text-[15.5px] leading-[1.62] text-body">
              This subscription was already activated, so you do not need to do
              anything else. You will continue receiving one brief a month and
              can unsubscribe at any time from the footer of any email.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/news" className="btn btn-dark btn-sm">
            Browse updates &amp; news
          </Link>
          <Link
            href="/newsletter/confirm/unsubscribe"
            className="btn btn-light btn-sm"
          >
            Manage unsubscribe
          </Link>
        </div>
      </section>
    );
  }

  if (state === "expired") {
    return (
      <section
        data-testid="newsletter-confirm-state"
        data-state="expired"
        className="card-surface max-w-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-status-research-border bg-status-research-bg text-status-research-fg">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-[26px] font-normal leading-[1.2] text-ink">
              This confirmation link is invalid or expired
            </h2>
            <p className="text-[15.5px] leading-[1.62] text-body">
              Double opt-in confirmation links work once and expire after 48
              hours. Enter your email address again on the news page to request
              a fresh confirmation link.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/news#footer-newsletter" className="btn btn-dark btn-sm">
            Subscribe again
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/contact" className="btn btn-light btn-sm">
            Contact support
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="newsletter-confirm-state"
      data-state="pending"
      className="card-surface max-w-2xl p-6 sm:p-8 space-y-5"
    >
      <div className="flex items-start gap-3.5">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-paper-2 text-primary">
          <Mail className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="font-serif text-[26px] font-normal leading-[1.2] text-ink">
            Double opt-in confirmation
          </h2>
          <p className="text-[15.5px] leading-[1.62] text-body">
            To join the monthly brief (one clear email a month covering
            legal-status changes and new research), open the confirmation link
            sent to your inbox after subscribing. Each link works once and
            expires after 48 hours.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <Link href="/news#footer-newsletter" className="btn btn-dark btn-sm">
          Go to newsletter sign-up
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          href="/newsletter/confirm/unsubscribe"
          className="btn btn-light btn-sm"
        >
          Unsubscribe page
        </Link>
        <Link href="/privacy" className="btn btn-light btn-sm">
          Privacy policy
        </Link>
      </div>
    </section>
  );
}
