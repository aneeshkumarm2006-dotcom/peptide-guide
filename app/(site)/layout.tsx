import type { ReactNode } from "react";
import { NewsletterPopupLazy } from "@/components/newsletter/newsletter-popup-lazy";
import { ConsentManager } from "@/components/site/consent-manager";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { VercelTelemetry } from "@/components/site/vercel-telemetry";
import { getPublicEnv } from "@/lib/env-client";

export default function SiteLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const { NEXT_PUBLIC_GA_ID, NEXT_PUBLIC_CLARITY_ID } = getPublicEnv();

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <NewsletterPopupLazy />
      <ConsentManager
        gaId={NEXT_PUBLIC_GA_ID}
        clarityId={NEXT_PUBLIC_CLARITY_ID}
      />
      <VercelTelemetry />
    </>
  );
}
