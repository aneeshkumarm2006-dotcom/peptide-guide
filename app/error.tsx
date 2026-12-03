"use client";

import { ErrorBoundaryContent } from "@/components/site/error-boundary-content";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function RootErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        <ErrorBoundaryContent error={error} reset={reset} />
      </main>
      <SiteFooter />
    </>
  );
}
