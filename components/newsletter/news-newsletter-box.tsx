"use client";

import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import { useNewsletterSubscribe } from "@/components/newsletter/use-newsletter-subscribe";
import { TurnstileWidget } from "@/components/site/turnstile-widget";

/**
 * Permanent monthly newsletter sign-up box rendered on `/news` (D5, techstack §9).
 * Carries `#footer-newsletter` so the header CTA scrolls smoothly here without
 * rendering a duplicate box in the footer directly underneath.
 */
export function NewsNewsletterBox() {
  const form = useNewsletterSubscribe({ placement: "news" });

  const buttonLabel =
    form.submitPhase === "verifying"
      ? "Verifying…"
      : form.submitPhase === "submitting"
        ? "Subscribing…"
        : "Subscribe";

  return (
    <section
      id="footer-newsletter"
      data-testid="news-newsletter-box"
      aria-labelledby="news-newsletter-heading"
      className="scroll-mt-24 rounded-[24px] border border-[#D4E1E7] bg-gradient-to-b from-[#E8F3F9] to-[#F5FAFC] p-6 sm:p-8"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <p className="eyebrow text-primary-hover">Monthly brief</p>
          <h2
            id="news-newsletter-heading"
            className="mt-2 font-serif text-[26px] font-normal leading-[1.18] tracking-[-0.02em] text-ink sm:text-[30px]"
          >
            One clear email a month.
          </h2>
          <p className="mt-2 text-[15px] leading-[1.58] text-body">
            Legal-status changes, primary regulatory notices, and plain-English
            summaries of major human trials. No ads, no sponsors, unsubscribe
            any time.
          </p>
        </div>

        <form
          onSubmit={form.handleSubmit}
          noValidate
          className="w-full max-w-md shrink-0"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor="news-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="news-newsletter-email"
              name="email"
              type="email"
              value={form.email}
              onFocus={form.turnstile.activate}
              onChange={(event) => form.setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="h-[46px] flex-1 rounded-full border border-input bg-card px-4 text-[15px] text-ink placeholder:text-eyebrow/85"
            />
            <button
              type="submit"
              disabled={form.isSubmitting}
              className="btn btn-dark btn-sm h-[46px] disabled:cursor-not-allowed disabled:opacity-65"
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
            <label htmlFor="news-newsletter-website">
              Leave this field empty
            </label>
            <input
              id="news-newsletter-website"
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

          <p className="mt-2 text-[12.5px] text-eyebrow">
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

          {form.feedback ? (
            <p
              role={form.feedback.kind === "error" ? "alert" : "status"}
              aria-live="polite"
              data-testid="news-newsletter-status"
              className={
                form.feedback.kind === "error"
                  ? "mt-2 text-[13.5px] font-medium text-destructive"
                  : "mt-2 text-[13.5px] font-medium text-status-approved-fg"
              }
            >
              {form.feedback.text}
            </p>
          ) : null}
        </form>
      </div>
    </section>
  );
}
