"use client";

import dynamic from "next/dynamic";

/**
 * The popup renders nothing for its first 5 seconds, so its code (form hook,
 * Turnstile loader, focus trap) is split out and loaded after the page has
 * hydrated instead of competing with it. `ssr: false` is allowed here because
 * this wrapper is a client component.
 */
const NewsletterPopup = dynamic(
  () =>
    import("@/components/newsletter/newsletter-popup").then(
      (mod) => mod.NewsletterPopup,
    ),
  { ssr: false },
);

export function NewsletterPopupLazy() {
  return <NewsletterPopup />;
}
