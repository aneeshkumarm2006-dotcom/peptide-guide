"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";

/**
 * V3-styled monthly newsletter CTA band used at the end of the Home page (D10, D5).
 * Carries `#footer-newsletter` on `/` so the header "Monthly brief" button jumps cleanly
 * here without duplicating the footer newsletter box directly underneath.
 */
export function HomeNewsletterCta() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@") || !trimmed.includes(".")) {
      setStatus("Enter a valid email address to continue.");
      return;
    }
    setStatus(
      "Newsletter delivery is being wired up for launch. Nothing was stored or sent.",
    );
    setEmail("");
  }

  return (
    <div
      id="footer-newsletter"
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
        onSubmit={handleSubmit}
        noValidate
        className="mx-auto mt-7 flex max-w-[540px] flex-col gap-2.5 sm:flex-row"
      >
        <label htmlFor="home-newsletter-email" className="sr-only">
          Email address
        </label>
        <input
          id="home-newsletter-email"
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          className="h-[50px] flex-1 rounded-full border border-input bg-card px-5 text-[15.5px] text-ink placeholder:text-eyebrow/85"
        />
        <button type="submit" className="btn btn-dark h-[50px]">
          <Mail className="h-4 w-4" aria-hidden="true" />
          Get the monthly brief
        </button>
      </form>

      {status ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-3.5 text-[14px] font-medium text-primary-hover"
        >
          {status}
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
