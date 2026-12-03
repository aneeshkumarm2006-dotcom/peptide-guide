"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, Loader2, Mail, X } from "lucide-react";
import { useNewsletterSubscribe } from "@/components/newsletter/use-newsletter-subscribe";
import { TurnstileWidget } from "@/components/site/turnstile-widget";
import {
  isNewsletterPopupEligiblePath,
  shouldShowNewsletterPopup,
  writeBrowserNewsletterCookie,
} from "@/lib/newsletter/cookie";

const POPUP_DELAY_MS = 5_000;
const CALCULATOR_IDLE_WAIT_MS = 3_000;
const RETRY_INTERVAL_MS = 1_000;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])';

function isElementInsideCalculator(node: EventTarget | null): boolean {
  if (!(node instanceof Element)) return false;
  return Boolean(node.closest('[data-calculator-root="true"]'));
}

function isCalculatorInputFocused(): boolean {
  if (typeof document === "undefined") return false;
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  if (!active.closest('[data-calculator-root="true"]')) return false;
  const tag = active.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function hasOtherDialogOpen(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.querySelector('[role="dialog"]:not([data-newsletter-popup="true"])'),
  );
}

/**
 * Site-wide monthly brief popup (techstack §9, D5):
 * - Opens 5 s after landing on public pages only (never `/admin` or `/newsletter/*`).
 * - Respects `mpg_nl` cookie: closed → 30 days, subscribed → never show again.
 * - Desktop: centred modal; mobile: bottom sheet covering ≤ 40% of viewport height.
 * - Close button + Esc work, focus is trapped while open and restored on close.
 * - Title uses `<h2>` (never `<h1>`).
 * - Defers while the visitor is focused in or typing inside any calculator.
 */
export function NewsletterPopup() {
  const pathname = usePathname();
  const dialogId = useId();
  const titleId = `${dialogId}-title`;
  const descId = `${dialogId}-desc`;
  const emailId = `${dialogId}-email`;
  const honeypotId = `${dialogId}-website`;

  const [open, setOpen] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const lastCalculatorActivityRef = useRef<number>(0);
  const subscribedInPopupRef = useRef(false);

  const form = useNewsletterSubscribe({
    placement: "popup",
    onSuccess: () => {
      subscribedInPopupRef.current = true;
    },
  });

  const eligiblePath = isNewsletterPopupEligiblePath(pathname);

  const dismissPopup = useCallback((recordClosedCookie: boolean) => {
    if (recordClosedCookie) {
      writeBrowserNewsletterCookie("closed");
    }
    setOpen(false);
    const prevFocus = previousFocusRef.current;
    previousFocusRef.current = null;
    if (prevFocus && prevFocus.isConnected) {
      prevFocus.focus();
    }
  }, []);

  // Track active typing/focus inside any calculator so the popup waits until the visitor finishes.
  useEffect(() => {
    if (!eligiblePath) return;

    function recordCalculatorActivity(event: Event) {
      if (isElementInsideCalculator(event.target)) {
        lastCalculatorActivityRef.current = Date.now();
      }
    }

    document.addEventListener("input", recordCalculatorActivity, true);
    document.addEventListener("keydown", recordCalculatorActivity, true);
    document.addEventListener("change", recordCalculatorActivity, true);
    document.addEventListener("focusin", recordCalculatorActivity, true);

    return () => {
      document.removeEventListener("input", recordCalculatorActivity, true);
      document.removeEventListener("keydown", recordCalculatorActivity, true);
      document.removeEventListener("change", recordCalculatorActivity, true);
      document.removeEventListener("focusin", recordCalculatorActivity, true);
    };
  }, [eligiblePath]);

  // Listen for in-tab cookie updates (e.g. if user subscribes via footer/home within the first 5 s).
  useEffect(() => {
    function handleCookieSync() {
      if (
        !subscribedInPopupRef.current &&
        !shouldShowNewsletterPopup(document.cookie, pathname)
      ) {
        setOpen(false);
      }
    }
    window.addEventListener("mpg:newsletter-cookie", handleCookieSync);
    return () => {
      window.removeEventListener("mpg:newsletter-cookie", handleCookieSync);
    };
  }, [pathname]);

  // Schedule popup opening 5 seconds after landing, deferring if calculator is active.
  useEffect(() => {
    if (open) return;
    if (!eligiblePath) return;
    if (!shouldShowNewsletterPopup(document.cookie, pathname)) return;

    let timerId: number | null = null;
    let cancelled = false;

    const tryOpen = () => {
      if (cancelled) return;
      if (!shouldShowNewsletterPopup(document.cookie, pathname)) return;

      const calcBusy =
        isCalculatorInputFocused() ||
        Date.now() - lastCalculatorActivityRef.current <
          CALCULATOR_IDLE_WAIT_MS;

      if (calcBusy || hasOtherDialogOpen()) {
        timerId = window.setTimeout(tryOpen, RETRY_INTERVAL_MS);
        return;
      }

      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setOpen(true);
    };

    timerId = window.setTimeout(tryOpen, POPUP_DELAY_MS);
    document.documentElement.dataset.nlPopupArmed = "true";

    return () => {
      cancelled = true;
      delete document.documentElement.dataset.nlPopupArmed;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [eligiblePath, pathname, open]);

  // Focus management, focus trap, and Escape handling while open.
  useEffect(() => {
    if (!open) return;

    const frame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        const alreadySubscribed = form.feedback?.kind === "success";
        dismissPopup(!alreadySubscribed);
        return;
      }

      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;

      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;

      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;

      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          !panel.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !panel.contains(document.activeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, dismissPopup, form.feedback?.kind]);

  if (!open || !eligiblePath) {
    return null;
  }

  const isSuccess = form.feedback?.kind === "success";
  const buttonLabel =
    form.submitPhase === "verifying"
      ? "Verifying…"
      : form.submitPhase === "submitting"
        ? "Subscribing…"
        : "Subscribe";

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[90] flex items-end justify-center sm:inset-0 sm:items-center sm:p-4"
      data-testid="newsletter-popup-backdrop"
    >
      {/* Desktop subtle dim backdrop; hidden on mobile so main page stays readable */}
      <div
        aria-hidden="true"
        onClick={() => dismissPopup(!isSuccess)}
        className="hidden sm:fixed sm:inset-0 sm:block sm:bg-ink/35"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-newsletter-popup="true"
        data-testid="newsletter-popup"
        className="relative z-10 w-full max-h-[40svh] overflow-y-auto rounded-t-[20px] border-t border-border bg-card px-4 pt-4 pb-4 shadow-[0_-12px_32px_-12px_rgba(12,26,36,0.22)] sm:max-h-[85vh] sm:max-w-[460px] sm:rounded-[24px] sm:border sm:p-7 sm:shadow-[0_24px_60px_-24px_rgba(12,26,36,0.34)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow text-primary">Monthly brief</p>
            <h2
              id={titleId}
              className="mt-1 font-serif text-[20px] font-normal leading-[1.18] tracking-[-0.02em] text-ink sm:mt-2 sm:text-[26px]"
            >
              One clear email a month.
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => dismissPopup(!isSuccess)}
            aria-label="Close newsletter sign-up"
            data-testid="newsletter-popup-close"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-paper-2 text-ink transition-colors hover:bg-muted sm:h-9 sm:w-9"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p
          id={descId}
          className="mt-1.5 text-[13.5px] leading-[1.45] text-body sm:mt-2.5 sm:text-[15px] sm:leading-[1.58]"
        >
          Legal-status changes and new research, once a month.{" "}
          <span className="hidden sm:inline">
            No ads, no sponsors, unsubscribe any time.
          </span>
        </p>

        {isSuccess ? (
          <div
            role="status"
            aria-live="polite"
            data-testid="newsletter-popup-status"
            className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-status-approved-border bg-status-approved-bg px-3.5 py-2.5 text-[13.5px] text-status-approved-fg sm:mt-5 sm:px-4 sm:py-3 sm:text-[14px]"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{form.feedback?.text}</span>
          </div>
        ) : (
          <form
            onSubmit={form.handleSubmit}
            noValidate
            className="mt-3 sm:mt-5"
          >
            <div className="flex flex-row gap-2 sm:flex-col sm:gap-2.5">
              <label htmlFor={emailId} className="sr-only">
                Email address
              </label>
              <input
                id={emailId}
                name="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onFocus={form.turnstile.activate}
                onChange={(event) => form.setEmail(event.target.value)}
                placeholder="you@example.com"
                className="h-[40px] min-w-0 flex-1 rounded-full border border-input bg-paper-2 px-3.5 text-[14.5px] text-ink placeholder:text-eyebrow/85 sm:h-[46px] sm:flex-none sm:px-4 sm:text-[15px]"
              />
              <button
                type="submit"
                disabled={form.isSubmitting}
                className="btn btn-dark btn-sm h-[40px] shrink-0 px-4 sm:h-[46px] sm:w-full disabled:cursor-not-allowed disabled:opacity-65"
              >
                {form.isSubmitting ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Mail className="h-4 w-4" aria-hidden="true" />
                )}
                {buttonLabel}
              </button>
            </div>

            {/* Honeypot */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor={honeypotId}>Leave this field empty</label>
              <input
                id={honeypotId}
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.honeypot}
                onChange={(event) => form.setHoneypot(event.target.value)}
              />
            </div>

            {form.turnstile.enabled ? (
              <TurnstileWidget
                enabled={form.turnstile.enabled}
                resetKey={form.turnstile.resetKey}
                onTokenChange={form.turnstile.handleTokenChange}
                onStatusChange={form.turnstile.handleStatusChange}
                className="mt-2.5"
              />
            ) : null}

            {form.feedback?.kind === "error" ? (
              <p
                role="alert"
                data-testid="newsletter-popup-error"
                className="mt-2 text-[13px] font-medium text-destructive"
              >
                {form.feedback.text}
              </p>
            ) : null}

            <p className="mt-2 text-[12px] leading-[1.4] text-eyebrow sm:mt-3 sm:text-[12.5px]">
              Double opt-in, once a month. By subscribing you agree to our{" "}
              <Link
                href="/privacy"
                prefetch={false}
                onClick={() => dismissPopup(false)}
                className="text-primary underline underline-offset-2 hover:text-primary-hover"
              >
                privacy policy
              </Link>
              .
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
