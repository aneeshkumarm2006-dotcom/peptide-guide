import { PER_VIAL_MIN_WORDS } from "@/lib/admin/config";
import { countWords } from "@/lib/data/formatters";
import type {
  PerVialPageSummaryDTO,
  PeptideDetailDTO,
} from "@/lib/data/types";
import type { PerVialNote, SyringeType } from "@/lib/schemas/index";

/**
 * Per-vial reconstitution pages: `/tools/reconstitution-calculator/{peptide}-{mg}`.
 *
 * A page exists only for a vial size that has an entry in the peptide's
 * `perVialNotes`, and only once that entry is published with at least
 * `PER_VIAL_MIN_WORDS` words of notes.
 */

/** Fallbacks for a per-vial page when neither the entry nor the peptide's preset sets a value. */
export const PER_VIAL_DEFAULT_WATER_ML = 2;
export const PER_VIAL_DEFAULT_DOSE_MCG = 250;
export const PER_VIAL_DEFAULT_SYRINGE: SyringeType = "U-100";

/** "5" for 5 mg, "2-5" for 2.5 mg (a hyphen keeps the URL free of dots). */
export function formatVialMg(vialMg: number): string {
  return String(vialMg).replace(".", "-");
}

export function perVialSlug(peptideSlug: string, vialMg: number): string {
  return `${peptideSlug}-${formatVialMg(vialMg)}`;
}

export function perVialHref(peptideSlug: string, vialMg: number): string {
  return `/tools/reconstitution-calculator/${perVialSlug(peptideSlug, vialMg)}`;
}

/** The H1 and link text for a per-vial page. */
export function perVialTitle(peptideName: string, vialMg: number): string {
  return `${peptideName} ${vialMg} mg vial: reconstitution maths`;
}

/** True when the entry is published and its notes are long enough to stand on their own. */
export function isPerVialPublishable(note: PerVialNote): boolean {
  return (
    note.status === "published" && countWords(note.notes) >= PER_VIAL_MIN_WORDS
  );
}

export interface PerVialCalculatorDefaults {
  vialMg: number;
  waterMl: number;
  targetDoseMcg: number;
  syringeType: SyringeType;
}

/** Entry value, then the peptide's preset, then the starter figures. */
export function perVialCalculatorDefaults(
  peptide: Pick<PeptideDetailDTO, "reconstitutionPreset">,
  note: PerVialNote,
): PerVialCalculatorDefaults {
  const preset = peptide.reconstitutionPreset;
  return {
    vialMg: note.vialMg,
    waterMl: note.waterMl ?? preset?.waterMl ?? PER_VIAL_DEFAULT_WATER_ML,
    targetDoseMcg:
      note.targetDoseMcg ?? preset?.targetDoseMcg ?? PER_VIAL_DEFAULT_DOSE_MCG,
    syringeType:
      note.syringeType ?? preset?.syringeType ?? PER_VIAL_DEFAULT_SYRINGE,
  };
}

type PerVialSource = Pick<
  PeptideDetailDTO,
  "slug" | "name" | "legalStatus" | "perVialNotes"
>;

/**
 * Every publishable per-vial page across the given peptides, sorted by peptide
 * name then vial size. A repeated URL slug keeps only its first page.
 */
export function listPerVialPages(
  peptides: readonly PerVialSource[],
): PerVialPageSummaryDTO[] {
  const pages: PerVialPageSummaryDTO[] = [];
  const seen = new Set<string>();
  for (const peptide of peptides) {
    for (const note of peptide.perVialNotes) {
      if (!isPerVialPublishable(note)) continue;
      const slug = perVialSlug(peptide.slug, note.vialMg);
      if (seen.has(slug)) continue;
      seen.add(slug);
      pages.push({
        slug,
        peptideSlug: peptide.slug,
        peptideName: peptide.name,
        legalStatus: peptide.legalStatus,
        vialMg: note.vialMg,
      });
    }
  }
  return pages.sort(
    (a, b) =>
      a.peptideName.localeCompare(b.peptideName) || a.vialMg - b.vialMg,
  );
}
