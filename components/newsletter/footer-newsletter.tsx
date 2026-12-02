"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail } from "lucide-react";

export function FooterNewsletter() {
  const pathname = usePathname();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  // Home renders the full D10 V3 newsletter CTA directly above the footer.
  if (pathname === "/") {
    return null;
  }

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
          onSubmit={handleSubmit}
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
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="h-[44px] flex-1 rounded-full border border-input bg-paper-2 px-4 text-[15px] text-ink placeholder:text-eyebrow/85"
            />
            <button type="submit" className="btn btn-dark btn-sm h-[44px]">
              <Mail className="h-4 w-4" aria-hidden="true" />
              Subscribe
            </button>
          </div>
          <p className="mt-2 text-[12.5px] text-eyebrow">
            Double opt-in. Read our{" "}
            <Link
              href="/privacy"
              prefetch={false}
              className="text-primary underline underline-offset-2 hover:text-primary-hover"
            >
              privacy policy
            </Link>
            .
          </p>
          {status ? (
            <p
              role="status"
              aria-live="polite"
              className="mt-2 text-[13.5px] font-medium text-primary-hover"
            >
              {status}
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
