"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { useNewsletterSubscribe } from "@/components/newsletter/use-newsletter-subscribe";
import { TurnstileWidget } from "@/components/site/turnstile-widget";

export function FooterNewsletter() {
  const pathname = usePathname();
  const form = useNewsletterSubscribe({ placement: "footer" });

  // Home, /news, and transactional /newsletter/* pages omit the duplicate footer sign-up box.
  if (
    pathname === "/" ||
    pathname === "/news" ||
    pathname.startsWith("/newsletter")
  ) {
    return null;
  }

  const buttonLabel =
    form.submitPhase === "verifying"
      ? "Verifying…"
      : form.submitPhase === "submitting"
        ? "Subscribing…"
        : "Subscribe";

  return (
    <div
      id="footer-newsletter"
      data-testid="footer-newsletter-box"
      className="rounded-[20px] border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-lg">
          <p className="eyebrow">Monthly brief</p>
          <p className="mt-2 font-serif text-[22px] leading-[1.2] tracking-[-0.02em] text-ink">
            One clear email a month.
          </p>
          <p className="mt-1.5 text-[14.5px] leading-[1.5] text-body">
            Legal-status changes and new research summaries, once a month. No
            ads, no sponsors, unsubscribe any time.
          </p>
        </div>

        <form
          onSubmit={form.handleSubmit}
          noValidate
          className="w-full max-w-md shrink-0"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor="footer-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-newsletter-email"
              name="email"
              type="email"
              value={form.email}
              onFocus={form.turnstile.activate}
              onChange={(event) => form.setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="h-[44px] flex-1 rounded-full border border-input bg-paper-2 px-4 text-[15px] text-ink placeholder:text-eyebrow/85"
            />
            <button
              type="submit"
              disabled={form.isSubmitting}
              className="btn btn-dark btn-sm h-[44px] disabled:cursor-not-allowed disabled:opacity-65"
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
            <label htmlFor="footer-newsletter-website">
              Leave this field empty
            </label>
            <input
              id="footer-newsletter-website"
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
              data-testid="footer-newsletter-status"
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
    </div>
  );
}
