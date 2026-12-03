/**
 * Plain constants shared by schemas and client components. This file must never
 * import Zod: client code (peptide index filters) imports from here so the
 * validation library stays out of public page bundles.
 */

/** D6 canonical 4-tier evidence grades. */
export const EVIDENCE_GRADES = ["A", "B", "C", "D"] as const;
export type EvidenceGrade = (typeof EVIDENCE_GRADES)[number];

/** D7 canonical legal-status categories (never name regulators in badge labels). */
export const LEGAL_STATUSES = [
  "approved",
  "compoundable",
  "research-only",
  "restricted",
] as const;
export type LegalStatus = (typeof LEGAL_STATUSES)[number];
