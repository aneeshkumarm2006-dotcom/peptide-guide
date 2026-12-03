"use client";

import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import { useNewsletterSubscribe } from "@/components/newsletter/use-newsletter-subscribe";
import { TurnstileWidget } from "@/components/site/turnstile-widget";

/**
 * V3-styled monthly newsletter CTA band used at the end of the Home page (D10, D5).
 * Carries `#footer-newsletter` on `/` so the header "Monthly brief" button jumps cleanly
 * here without duplicating the footer newsletter box directly underneath.
 */
export function HomeNewsletterCta() {
  const form = useNewsletterSubscribe({ placement: "home" });

  const buttonLabel =
    form.submitPhase === "verifying"
      ? "Verifying…"
      : form.submitPhase === "submitting"
        ? "Subscribing…"
        : "Get the monthly brief";

  return (
    <div
      id="footer-newsletter"
      data-testid="home-newsletter-cta"
      className="scroll-mt-24 rounded-[30px] border border-[#D4E1E7] bg-gradient-to-b from-[#E8F3F9] to-[#F5FAFC] px-6 py-10 text-center sm:px-12 sm:py-16"
    >
      <p className="eyebrow text-primary-hover">Monthly brief</p>
      <h2 className="heading-section mx-auto mt-3 max-w-[16ch]">
        One clear email a month.
      </h2>
      <p className="sub mx-auto mt-3.5 max-w-[44ch]">
        Legal-status changes, new peptide profiles, and plain-English summaries
        of major trials. No ads, no sponsors, unsubscribe any time.
      </p>

      <form
        onSubmit={form.handleSubmit}
        noValidate
        className="mx-auto mt-7 max-w-[540px]"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="home-newsletter-email" className="sr-only">
            Email address
          </label>
          <input
            id="home-newsletter-email"
            name="email"
            type="email"
            value={form.email}
            onFocus={form.turnstile.activate}
            onChange={(event) => form.setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="h-[50px] flex-1 rounded-full border border-input bg-card px-5 text-[15.5px] text-ink placeholder:text-eyebrow/85"
          />
          <button
            type="submit"
            disabled={form.isSubmitting}
            className="btn btn-dark h-[50px] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {form.isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mail className="h-4 w-4" aria-hidden="true" />
            )}
            {buttonLabel}
          </button>
        </div>

        <div className="sr-only" aria-hidden="true">
          <label htmlFor="home-newsletter-website">Leave this field empty</label>
          <input
            id="home-newsletter-website"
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
            className="mx-auto mt-3 max-w-[320px]"
          />
        ) : null}
      </form>

      {form.feedback ? (
        <p
          role={form.feedback.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          data-testid="home-newsletter-status"
          className={
            form.feedback.kind === "error"
              ? "mt-3.5 text-[14px] font-medium text-destructive"
              : "mt-3.5 text-[14px] font-medium text-status-approved-fg"
          }
        >
          {form.feedback.text}
        </p>
      ) : null}

      <p className="mt-3 text-[13px] text-eyebrow">
        Double opt-in, once a month. Read our{" "}
        <Link
          href="/privacy"
          prefetch={false}
          className="text-primary underline underline-offset-2 hover:text-primary-hover"
        >
          privacy policy
        </Link>
        .
      </p>
    </div>
  );
}
