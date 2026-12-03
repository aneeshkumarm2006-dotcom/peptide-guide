"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import Script from "next/script";
import { buildClarityBootstrap } from "@/lib/consent/consent";

interface AnalyticsLoadersProps {
  /** Set only when the visitor has consented and the GA4 ID is valid. */
  gaId?: string;
  /** Set only when the visitor has consented and the Clarity ID is valid. */
  clarityId?: string;
}

/**
 * The only place GA4 and Clarity are mounted. `ConsentManager` imports this
 * lazily, so none of this code (about 10 KB gzipped) is downloaded until a
 * visitor accepts analytics.
 */
export function AnalyticsLoaders({ gaId, clarityId }: AnalyticsLoadersProps) {
  return (
    <>
      {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
      {clarityId ? (
        <Script id="clarity-init" strategy="afterInteractive">
          {buildClarityBootstrap(clarityId)}
        </Script>
      ) : null}
    </>
  );
}
