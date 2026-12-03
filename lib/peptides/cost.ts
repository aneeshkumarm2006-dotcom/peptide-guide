import type { PriceRange } from "@/lib/schemas/index";

/**
 * Cost explainers: `/peptides/{slug}/cost`.
 *
 * A peptide gets a cost page only when it has written explainer copy, at least
 * one price range and a date the prices were checked. Prices come from
 * non-seller sources and are shown as ranges, never as offers.
 */

interface CostSource {
  costNotes?: string | null;
  priceRanges: readonly PriceRange[];
  priceCheckedDate: string | null;
}

export function hasCostExplainer(peptide: CostSource): boolean {
  return (
    Boolean(peptide.costNotes?.trim()) &&
    peptide.priceRanges.length > 0 &&
    Boolean(peptide.priceCheckedDate)
  );
}

export function costHref(peptideSlug: string): string {
  return `/peptides/${peptideSlug}/cost`;
}

/** Lowest and highest figure across every price range, or null when there are none. */
export function overallPriceBounds(
  ranges: readonly PriceRange[],
): { lowUsd: number; highUsd: number } | null {
  if (ranges.length === 0) return null;
  return {
    lowUsd: Math.min(...ranges.map((range) => range.lowUsd)),
    highUsd: Math.max(...ranges.map((range) => range.highUsd)),
  };
}

/** Days from `checked` to `now`, rounded down. Null when `checked` is not a date. */
export function daysSincePriceCheck(
  checked: string | Date | null | undefined,
  now: Date,
): number | null {
  if (!checked) return null;
  const date = checked instanceof Date ? checked : new Date(checked);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor((now.getTime() - date.getTime()) / 86_400_000);
}

/** Prices older than this are flagged in the admin checklist. */
export const PRICE_CHECK_MAX_AGE_DAYS = 120;
