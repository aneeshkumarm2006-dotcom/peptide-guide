"use client";

import Link from "next/link";
import { AlertTriangle, Flag, Home, RefreshCw } from "lucide-react";

export interface ErrorBoundaryContentProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export function ErrorBoundaryContent({
  error,
  reset,
}: ErrorBoundaryContentProps) {
  return (
    <section className="py-12 sm:py-20">
      <div className="wrap">
        <div className="card-surface max-w-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-status-restricted-border bg-status-restricted-bg text-status-restricted-fg">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <p className="eyebrow">Application error</p>
              <h1 className="heading-page">Something went wrong.</h1>
              <p className="lede text-[16.5px]">
                This page hit an unexpected error while loading. Try reloading
                the section, or return to the home page.
              </p>
              {error.digest ? (
                <p className="font-mono text-[12px] text-eyebrow">
                  Reference: {error.digest}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => reset()}
              className="btn btn-dark btn-sm"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
            <Link href="/" className="btn btn-light btn-sm">
              <Home className="h-4 w-4" aria-hidden="true" />
              Back to home
            </Link>
            <Link href="/contact?type=error" className="btn btn-light btn-sm">
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              Report an error
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
