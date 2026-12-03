import type { Metadata } from "next";
import { NotFoundContent } from "@/components/site/not-found-content";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export const metadata: Metadata = {
  title: "Page not found (404)",
  description:
    "The page you requested could not be found on My Peptide Guide. Use site search or browse peptides, goals, and dosing calculators.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootNotFoundPage() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        <NotFoundContent />
      </main>
      <SiteFooter />
    </>
  );
}
