import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { PageShell } from "@/components/site/page-shell";
import { InteractionChecker } from "@/components/tools/interaction-checker";
import { getInteractionCheckerData } from "@/lib/data/interactions";

export const metadata: Metadata = {
  title: "Peptide Interaction Checker",
  description:
    "Pick two to five peptides and see which pairs have a documented, cited interaction in the notes stored with each profile. Nothing documented is not the same as safe.",
  robots: { index: false, follow: true },
};

export default async function InteractionCheckerPage() {
  const { peptides, hiddenUncitedCount } = await getInteractionCheckerData();

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Interaction checker" },
      ]}
      eyebrow="Reference tool · Needs review"
      title="Peptide interaction checker"
      subtitle="Choose two to five peptides. The checker lists any documented, cited interaction between each pair, and says plainly when nothing is documented."
      variant="health"
      currentPath="/tools/interaction-checker"
    >
      <KeyTakeaways
        variant="caution"
        eyebrow="Not reviewed yet"
        title="Needs medical reviewer check before launch"
      >
        <p>
          This tool shows what is written in our own interaction notes. No
          credentialed reviewer has signed them off, so treat the page as a
          draft. It is also kept out of search results until that happens.
        </p>
      </KeyTakeaways>

      <InteractionChecker peptides={peptides} />

      <section aria-labelledby="checker-method-heading" className="space-y-4">
        <div>
          <p className="eyebrow">Scope and limits</p>
          <h2 id="checker-method-heading" className="heading-section mt-1.5">
            How the checker works
          </h2>
        </div>
        <div className="card-surface p-5 sm:p-6">
          <ul className="prose-measure list-disc space-y-2.5 pl-5 text-[15px] leading-[1.62] text-body marker:text-primary">
            <li>
              Every note comes from the interaction list on a peptide profile,
              and every note carries a source. Notes without a source are held
              back
              {hiddenUncitedCount > 0
                ? ` (${hiddenUncitedCount} at the moment)`
                : ""}
              .
            </li>
            <li>
              Two peptides are linked only when one note names the other by
              name. A note about a drug class, such as glucose-lowering
              medicines, stays in that peptide&rsquo;s own list and is not
              treated as a verdict on every member of the class.
            </li>
            <li>
              The labels are Avoid, Caution and Monitor, as written in the
              source notes. There is no &ldquo;compatible&rdquo; result,
              because an absence of reports is not evidence of safety.
            </li>
            <li>
              Many of these peptides have never been tested together in people.
              Most notes rest on animal work, laboratory work or a drug
              class, and the mechanism line says which.
            </li>
            <li>
              Nothing here is a personal plan. Ask a pharmacist or clinician
              before combining any of these with each other or with other
              medicines.
            </li>
          </ul>
        </div>
      </section>

      <div>
        <Link
          href="/tools"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-primary hover:text-primary-hover"
        >
          <span>All tools</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </PageShell>
  );
}
