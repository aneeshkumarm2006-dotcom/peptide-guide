"use client";

import { Printer } from "lucide-react";

/** Opens the browser's print dialog. The print stylesheet shows the chart card alone. */
export function PrintChartButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn btn-primary btn-sm"
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      Print chart
    </button>
  );
}
