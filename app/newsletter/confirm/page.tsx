import { Suspense } from "react";
import type { Metadata } from "next";
import { NewsletterConfirmView } from "@/components/newsletter/newsletter-confirm-view";
import { PageShell } from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Confirm newsletter subscription",
  description:
    "Confirm your double opt-in subscription to the My Peptide Guide monthly brief.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NewsletterConfirmPage() {
  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Newsletter", href: "/news#footer-newsletter" },
        { label: "Confirm subscription" },
      ]}
      eyebrow="Monthly brief"
      title="Confirm your subscription"
      subtitle="Double opt-in keeps our monthly brief clean and ensures nobody is added without their permission."
      currentPath="/newsletter/confirm"
    >
      <Suspense
        fallback={
          <div className="card-surface max-w-2xl p-8">
            <p className="text-[15px] text-eyebrow">Checking confirmation status…</p>
          </div>
        }
      >
        <NewsletterConfirmView />
      </Suspense>
    </PageShell>
  );
}
