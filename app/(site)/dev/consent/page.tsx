import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ConsentManager } from "@/components/site/consent-manager";
import { CookieSettingsLink } from "@/components/site/cookie-settings-link";
import { PageShell } from "@/components/site/page-shell";

export const instant = false;

export const metadata: Metadata = {
  title: "Consent test page",
  robots: { index: false, follow: false },
};

/** Dummy IDs: shaped like real ones, wired to nothing. Used by the Playwright consent tests. */
const TEST_GA_ID = "G-TEST123456";
const TEST_CLARITY_ID = "testclar1";

export default async function DevConsentPage() {
  await connection();

  if (
    process.env.NODE_ENV === "production" &&
    process.env.ENABLE_DEV_PREVIEW !== "1"
  ) {
    notFound();
  }

  return (
    <PageShell
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "Consent test" }]}
      title="Consent banner test"
      subtitle="Renders the consent banner with dummy GA4 and Clarity IDs so the consent flow can be tested without real accounts. Hidden in production unless ENABLE_DEV_PREVIEW=1."
    >
      <p className="text-[15px] text-body">
        Reopen the banner with{" "}
        <CookieSettingsLink gaId={TEST_GA_ID} clarityId={TEST_CLARITY_ID} />.
      </p>
      <ConsentManager gaId={TEST_GA_ID} clarityId={TEST_CLARITY_ID} />
    </PageShell>
  );
}
