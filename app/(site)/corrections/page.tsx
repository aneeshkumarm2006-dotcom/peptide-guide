import type { Metadata } from "next";
import { CorrectionsLog } from "@/components/site/corrections-log";
import { PageShell } from "@/components/site/page-shell";
import { getPublishedCorrections } from "@/lib/data/index";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Corrections log",
  description:
    "Public ledger of verified factual, citation, and regulatory corrections made across My Peptide Guide, updated within 7 days of verification.",
  alternates: {
    canonical: absoluteUrl("/corrections"),
  },
};

export default async function CorrectionsPage() {
  const corrections = await getPublishedCorrections();

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Corrections" },
      ]}
      eyebrow="Accountability"
      title="Public corrections log"
      subtitle="When a reader or reviewer flags a verified factual error, misquoted trial number, or outdated regulatory status, we fix the page within 7 days and log the change here."
      currentPath="/corrections"
    >
      <CorrectionsLog corrections={corrections} />
    </PageShell>
  );
}
