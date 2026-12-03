import {
  buildReconstitutionChart,
  type ChartCell,
  type ReconstitutionChart as ReconstitutionChartData,
} from "@/lib/calc";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { cn } from "@/lib/utils";

/**
 * Printable reconstitution chart. Renders as plain HTML tables (no client
 * JavaScript) from `buildReconstitutionChart`, so the numbers always match the
 * calculator.
 */

function formatDose(doseMcg: number): string {
  return doseMcg >= 1000
    ? `${formatCalcNumber(doseMcg / 1000, 3)} mg`
    : `${formatCalcNumber(doseMcg, 3)} mcg`;
}

function CellValue({ cell }: { cell: ChartCell }) {
  return (
    <>
      <span
        className={cn(
          "font-medium",
          cell.flag === "ok" ? "text-ink" : "text-status-research-fg",
        )}
      >
        {formatCalcNumber(cell.units, 2)}
      </span>
      {cell.flag === "low" ? (
        <>
          <sup aria-hidden="true">*</sup>
          <span className="sr-only"> (under 2 units, hard to read)</span>
        </>
      ) : null}
      {cell.flag === "over" ? (
        <>
          <sup aria-hidden="true">†</sup>
          <span className="sr-only">
            {" "}
            (more than the syringe holds, needs more than one draw)
          </span>
        </>
      ) : null}
    </>
  );
}

export function ReconstitutionChart({
  chart = buildReconstitutionChart(),
}: {
  chart?: ReconstitutionChartData;
}) {
  return (
    <section
      aria-label="Reconstitution chart"
      className="print-card card-surface overflow-hidden p-4 sm:p-6"
    >
      <div className="print-only mb-4 border-b border-border pb-3">
        <p className="font-mono text-[10pt] uppercase tracking-[0.12em] text-eyebrow">
          My Peptide Guide · Reference card
        </p>
        <p className="mt-1 font-serif text-[16pt] text-ink">
          Reconstitution chart: syringe units per dose
        </p>
        <p className="mt-0.5 text-[9.5pt] text-body">
          Units to draw on a {chart.syringe} insulin syringe (100 units = 1 mL).
        </p>
      </div>

      <div className="print-card-grid grid grid-cols-1 gap-6 lg:grid-cols-3">
        {chart.tables.map((table) => (
          <div
            key={table.vialMg}
            className="min-w-0 break-inside-avoid overflow-x-auto"
          >
            <table
              data-testid={`chart-table-${table.vialMg}`}
              className="w-full border-collapse text-left text-[14px] tabular-nums"
            >
              <caption className="pb-2 text-left font-serif text-[20px] text-ink">
                {formatCalcNumber(table.vialMg, 3)} mg vial
              </caption>
              <thead>
                <tr className="border-b border-border bg-paper-2 align-bottom">
                  <th
                    scope="col"
                    className="px-2.5 py-2 font-mono text-[11.5px] font-medium uppercase tracking-[0.08em] text-eyebrow"
                  >
                    Dose
                  </th>
                  {table.columns.map((column) => (
                    <th
                      key={column.waterMl}
                      scope="col"
                      className="px-2.5 py-2 text-right font-mono text-[12px] font-medium text-ink"
                    >
                      {formatCalcNumber(column.waterMl, 3)} mL
                      <span className="block text-[11px] font-normal text-eyebrow">
                        {formatCalcNumber(column.mcgPerUnit, 3)} mcg/unit
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {table.rows.map((row) => (
                  <tr key={row.doseMcg}>
                    <th
                      scope="row"
                      className="px-2.5 py-2 font-mono text-[13px] font-medium text-ink-2"
                    >
                      {formatDose(row.doseMcg)}
                    </th>
                    {row.cells.map((cell, index) => (
                      <td
                        key={table.columns[index]?.waterMl}
                        className="px-2.5 py-2 text-right font-mono text-[14px]"
                      >
                        <CellValue cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <p className="mt-5 border-t border-border-subtle pt-3 text-[13px] leading-[1.55] text-eyebrow">
        <span aria-hidden="true">*</span> Under {chart.minMeasurableUnits}{" "}
        units: hard to read on the barrel, so more water spreads the same dose
        over more units. <span aria-hidden="true">†</span> More than the{" "}
        {chart.capacityUnits} units a {chart.syringe} syringe holds: the dose
        needs more than one draw, or less water.
      </p>
      <p className="print-only mt-3 border-t border-border pt-2.5 text-[9pt] text-eyebrow">
        Maths, not prescriptions. The doses are a grid of round numbers to read
        across, not recommendations. Educational reference only, not medical
        advice or a personal dosing plan.
      </p>
    </section>
  );
}
