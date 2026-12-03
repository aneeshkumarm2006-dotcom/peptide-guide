import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { PageShell } from "@/components/site/page-shell";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { ReconstitutionChart } from "@/components/tools/reconstitution-chart";
import { ToolCrossLinks } from "@/components/tools/tool-cross-links";
import { PrintChartButton } from "@/components/tools/print-chart-button";
import { UNITS_PER_ML, buildReconstitutionChart } from "@/lib/calc";

export const metadata: Metadata = {
  title: "Peptide Reconstitution Chart: Units per Dose",
  description:
    "A printable table of syringe units for common vial sizes and water volumes, built from the same maths as the reconstitution calculator. Maths, not prescriptions.",
};

export default function ReconstitutionChartPage() {
  const chart = buildReconstitutionChart();
  const sampleTable = chart.tables[1] ?? chart.tables[0];
  const sampleRow = sampleTable?.rows[2];
  const sampleColumn = sampleTable?.columns[1];
  const sampleCell = sampleRow?.cells[1];

  return (
    <PageShell
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Reconstitution chart" },
      ]}
      eyebrow="Maths, not prescriptions"
      title="Peptide reconstitution chart"
      subtitle="Syringe units for a grid of doses, across common vial sizes and water volumes. Read across to your vial and water, down to your dose."
      currentPath="/tools/reconstitution-chart"
      printCardMode
    >
      <div className="print-hide flex flex-wrap items-center gap-3">
        <PrintChartButton />
        <Link
          href="/tools/reconstitution-calculator"
          prefetch={false}
          className="inline-flex items-center gap-1 text-[14.5px] font-medium text-primary hover:text-primary-hover"
        >
          <span>Need a different vial or dose? Use the calculator</span>
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <ReconstitutionChart chart={chart} />

      <div className="print-hide">
        <KeyTakeaways
          variant="note"
          eyebrow="Maths, not prescriptions"
          title="A grid of round numbers"
        >
          <p>
            The doses down the side are round numbers to read across. They are
            not suggestions, and the chart does not say what dose anyone should
            take. Check every figure against your product label and with a
            pharmacist or clinician.
          </p>
        </KeyTakeaways>
      </div>

      <section
        aria-labelledby="chart-howto-heading"
        className="print-hide space-y-4"
      >
        <div>
          <p className="eyebrow">Reading the chart</p>
          <h2 id="chart-howto-heading" className="heading-section mt-1.5">
            How to read it
          </h2>
        </div>
        <div className="card-surface space-y-3 p-5 sm:p-6">
          {sampleTable && sampleRow && sampleColumn && sampleCell ? (
            <p className="prose-measure text-[15px] leading-[1.62] text-body">
              Find the table for your vial size, then the column for the water
              you added, then the row for your dose. For example, a{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(sampleTable.vialMg, 3)} mg
              </span>{" "}
              vial mixed with{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(sampleColumn.waterMl, 3)} mL
              </span>{" "}
              holds{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(sampleColumn.mcgPerUnit, 3)} mcg
              </span>{" "}
              in each syringe unit, so a{" "}
              <span className="font-mono text-ink">
                {formatCalcNumber(sampleRow.doseMcg, 3)} mcg
              </span>{" "}
              dose reads{" "}
              <strong className="font-mono font-medium text-ink">
                {formatCalcNumber(sampleCell.units, 2)} units
              </strong>
              .
            </p>
          ) : null}
          <p className="prose-measure text-[15px] leading-[1.62] text-body">
            Every {chart.syringe}-scale insulin syringe marks {UNITS_PER_ML} units
            to the millilitre, whatever its barrel size. A smaller barrel holds
            fewer units, so a draw above its last mark needs more than one fill.
          </p>
          <p className="prose-measure text-[15px] leading-[1.62] text-body">
            Powder displacement is ignored and the solution is assumed to be
            evenly mixed. Doses per vial and the other outputs are in the{" "}
            <Link
              href="/tools/reconstitution-calculator"
              prefetch={false}
              className="font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:text-primary-hover"
            >
              reconstitution calculator
            </Link>
            .
          </p>
        </div>
      </section>

      <ToolCrossLinks current="chart" />
    </PageShell>
  );
}
