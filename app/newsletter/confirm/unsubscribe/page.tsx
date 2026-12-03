import { Suspense } from "react";
import type { Metadata } from "next";
import { NewsletterUnsubscribeView } from "@/components/newsletter/newsletter-unsubscribe-view";
import { PageShell } from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Unsubscribe from the monthly brief",
  description:
    "Unsubscribe from the My Peptide Guide monthly email brief in one click.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NewsletterUnsubscribePage() {
  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Newsletter", href: "/newsletter/confirm" },
        { label: "Unsubscribe" },
      ]}
      eyebrow="Monthly brief"
      title="Unsubscribe from the monthly brief"
      subtitle="Leave the mailing list in one step. No account login or confirmation survey required."
      currentPath="/newsletter/confirm/unsubscribe"
    >
      <Suspense
        fallback={
          <div className="card-surface max-w-2xl p-8">
            <p className="text-[15px] text-eyebrow">Loading unsubscribe options…</p>
          </div>
        }
      >
        <NewsletterUnsubscribeView />
      </Suspense>
    </PageShell>
  );
}
