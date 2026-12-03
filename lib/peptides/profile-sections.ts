import type { ReferenceItem } from "@/components/site/references-list";
import type { TocItem } from "@/components/site/sticky-toc";
import type { PeptideDetailDTO, StudyDTO } from "@/lib/data/types";
import type { LabelDose } from "@/lib/schemas/index";

export interface PeptideQuickFactDescriptor {
  id: string;
  label: string;
  value: string;
  mono?: boolean;
  isLegalStatus?: boolean;
}

export interface PeptideCitationTarget {
  id: string;
  index: number;
  slug?: string;
  pmid?: string | null;
  doi?: string | null;
  label: string;
}

export interface StudyDesignSummary {
  humanCount: number;
  rctCount: number;
  observationalCount: number;
  animalCount: number;
  inVitroCount: number;
}

/**
 * PRD §9 rule: prescribing label doses are shown ONLY for approved drugs.
 * Non-approved compounds never render a label-doses table.
 */
export function getVisibleLabelDoses(peptide: PeptideDetailDTO): LabelDose[] {
  if (peptide.legalStatus !== "approved") {
    return [];
  }
  return peptide.labelDoses;
}

export function hasDosingSection(peptide: PeptideDetailDTO): boolean {
  return (
    getVisibleLabelDoses(peptide).length > 0 ||
    peptide.studyDoseRanges.length > 0
  );
}

export function hasSideEffectsSection(peptide: PeptideDetailDTO): boolean {
  return (
    peptide.sideEffects.length > 0 ||
    peptide.contraindications.length > 0 ||
    peptide.interactions.length > 0
  );
}

export function hasRelatedSection(
  peptide: PeptideDetailDTO,
  comparisonsCount: number,
  postsCount = 0,
  blendsCount = 0,
): boolean {
  return (
    comparisonsCount > 0 ||
    postsCount > 0 ||
    blendsCount > 0 ||
    peptide.relatedPeptides.length > 0 ||
    peptide.goals.length > 0
  );
}

export function summarizeStudyDesigns(
  studies: readonly StudyDTO[],
): StudyDesignSummary {
  let rctCount = 0;
  let observationalCount = 0;
  let animalCount = 0;
  let inVitroCount = 0;

  for (const study of studies) {
    if (study.type === "RCT") rctCount += 1;
    else if (study.type === "Observational") observationalCount += 1;
    else if (study.type === "Animal") animalCount += 1;
    else if (study.type === "In vitro") inVitroCount += 1;
  }

  return {
    humanCount: rctCount + observationalCount,
    rctCount,
    observationalCount,
    animalCount,
    inVitroCount,
  };
}

/**
 * Builds ordered PRD §7 quick-facts descriptors, omitting blank entries and
 * keeping approved label doses distinct from reported study doses.
 */
export function buildPeptideQuickFactDescriptors(
  peptide: PeptideDetailDTO,
): PeptideQuickFactDescriptor[] {
  const rows: PeptideQuickFactDescriptor[] = [];

  const typeText = peptide.isPeptide
    ? (peptide.chemicalClass?.trim() || peptide.category)
    : `Not a peptide — ${peptide.chemicalClass?.trim() || peptide.category}`;
  rows.push({ id: "type", label: "Type", value: typeText });

  if (peptide.routes.length > 0) {
    rows.push({
      id: "route",
      label: peptide.routes.length > 1 ? "Routes" : "Route",
      value: peptide.routes.join(" · "),
    });
  }

  const labelDoses = getVisibleLabelDoses(peptide);
  if (labelDoses.length > 0) {
    const primary = labelDoses[0]!;
    rows.push({
      id: "dose",
      label: "Label dose",
      value: `${primary.dose} — ${primary.indication}`,
    });
    if (primary.schedule) {
      rows.push({
        id: "frequency",
        label: "Label frequency",
        value: primary.schedule,
      });
    }
  } else if (peptide.studyDoseRanges.length > 0) {
    const primary = peptide.studyDoseRanges[0]!;
    rows.push({
      id: "dose",
      label: "Reported study dose",
      value: `${primary.doseRange} — ${primary.citation}`,
    });
    if (primary.frequency) {
      rows.push({
        id: "frequency",
        label: "Study frequency",
        value: primary.frequency,
      });
    }
  }

  if (peptide.halfLife.trim()) {
    rows.push({
      id: "half-life",
      label: "Half-life",
      value: peptide.halfLife.trim(),
      mono: true,
    });
  }

  if (peptide.storageDry.trim()) {
    rows.push({
      id: "storage-dry",
      label: "Storage (dry / unopened)",
      value: peptide.storageDry.trim(),
    });
  }

  if (peptide.storageMixed.trim()) {
    rows.push({
      id: "storage-mixed",
      label: "Storage (after mixing / in use)",
      value: peptide.storageMixed.trim(),
    });
  }

  rows.push({
    id: "legal-status",
    label: "Legal status",
    value: peptide.legalStatus,
    isLegalStatus: true,
  });

  rows.push({
    id: "rx",
    label: "Prescription required",
    value: peptide.rxRequired ? "Yes" : "No",
  });

  if (peptide.wadaStatus.trim()) {
    rows.push({
      id: "wada",
      label: "WADA status",
      value: peptide.wadaStatus.trim(),
    });
  }

  return rows;
}

function extractYearFromIso(iso: string | null | undefined, fallback = 2026): number {
  if (!iso) return fallback;
  const parsed = Number.parseInt(iso.slice(0, 4), 10);
  return Number.isFinite(parsed) && parsed >= 1900 && parsed <= 2100
    ? parsed
    : fallback;
}

/**
 * Compiles deduplicated primary references from linked studies, approved
 * prescribing label URLs, and regulatory primary sources.
 */
export function buildPeptideReferences(
  peptide: PeptideDetailDTO,
): ReferenceItem[] {
  const items: ReferenceItem[] = [];
  const seenUrls = new Set<string>();

  for (const study of peptide.studies) {
    items.push({
      id: study.slug,
      authors: study.authors ?? study.shortName ?? "Primary study",
      title: study.title,
      source: study.journal ?? "Peer-reviewed publication",
      year: study.year,
      pmid: study.pmid ?? undefined,
      doi: study.doi ?? undefined,
      url: study.url,
    });
    if (study.url) seenUrls.add(study.url);
  }

  const labelDoses = getVisibleLabelDoses(peptide);
  labelDoses.forEach((dose, idx) => {
    if (!dose.sourceUrl || seenUrls.has(dose.sourceUrl)) return;
    seenUrls.add(dose.sourceUrl);
    items.push({
      id: `label-source-${idx + 1}`,
      authors: "Prescribing information record",
      title: dose.citation,
      source: dose.indication,
      year: extractYearFromIso(peptide.regulatoryEntry?.checkedDate ?? peptide.updatedAt),
      url: dose.sourceUrl,
    });
  });

  const reg = peptide.regulatoryEntry;
  if (reg) {
    if (reg.sourceUrl && !seenUrls.has(reg.sourceUrl)) {
      seenUrls.add(reg.sourceUrl);
      items.push({
        id: `regulatory-${reg.slug}`,
        authors: "Regulatory record",
        title: reg.sourceTitle ?? `${peptide.name} regulatory source`,
        source: "Primary regulatory notice",
        year: extractYearFromIso(reg.checkedDate),
        url: reg.sourceUrl,
      });
    }

    reg.changeLog.forEach((change, idx) => {
      if (!change.sourceUrl || seenUrls.has(change.sourceUrl)) return;
      seenUrls.add(change.sourceUrl);
      items.push({
        id: `regulatory-log-${idx + 1}`,
        authors: "Regulatory notice",
        title: change.summary ?? change.to,
        source: "Primary regulatory update",
        year: extractYearFromIso(change.date),
        url: change.sourceUrl,
      });
    });
  }

  return items;
}

export function buildPeptideCitationTargets(
  peptide: PeptideDetailDTO,
  references: readonly ReferenceItem[],
): PeptideCitationTarget[] {
  const indexById = new Map<string, number>();
  references.forEach((ref, idx) => {
    indexById.set(ref.id, idx + 1);
  });

  const targets: PeptideCitationTarget[] = [];
  for (const study of peptide.studies) {
    const index = indexById.get(study.slug);
    if (!index) continue;
    targets.push({
      id: study.slug,
      index,
      slug: study.slug,
      pmid: study.pmid,
      doi: study.doi,
      label: `${study.shortName ?? study.title} (${study.year})`,
    });
  }
  return targets;
}

/**
 * Dynamically builds the sticky TOC in PRD §7 order, omitting any section
 * that has no data so the TOC never links to hidden sections.
 */
export function buildPeptideToc(
  peptide: PeptideDetailDTO,
  options: {
    comparisonsCount: number;
    postsCount?: number;
    blendsCount?: number;
    referencesCount: number;
  },
): TocItem[] {
  const toc: TocItem[] = [{ id: "quick-facts", label: "Quick facts" }];

  if (peptide.keyTakeaways.length > 0) {
    toc.push({ id: "key-takeaways", label: "Key takeaways" });
  }

  toc.push({ id: "how-it-works", label: "What it is & how it works" });
  toc.push({ id: "evidence", label: "What the evidence says" });

  if (hasDosingSection(peptide)) {
    toc.push({ id: "dosing", label: "Dosing" });
  }

  if (peptide.reconstitutionPreset !== null) {
    toc.push({ id: "reconstitution", label: "Reconstitution" });
  }

  if (hasSideEffectsSection(peptide)) {
    toc.push({ id: "side-effects", label: "Side effects & safety" });
  }

  toc.push({ id: "legal-status", label: "Legal status" });

  if (peptide.priceRanges.length > 0) {
    toc.push({ id: "cost", label: "Cost context" });
  }

  if (peptide.legalAccessSummary?.trim()) {
    toc.push({ id: "legal-access", label: "How people get it legally" });
  }

  if (
    hasRelatedSection(
      peptide,
      options.comparisonsCount,
      options.postsCount,
      options.blendsCount,
    )
  ) {
    toc.push({ id: "related", label: "Compare & related" });
  }

  if (peptide.faqs.length > 0) {
    toc.push({ id: "faq", label: "FAQ" });
  }

  if (options.referencesCount > 0) {
    toc.push({ id: "references", label: "References" });
  }

  return toc;
}

export function formatUsdRange(lowUsd: number, highUsd: number): string {
  const fmt = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  });
  if (lowUsd === highUsd) {
    return `$${fmt.format(lowUsd)}`;
  }
  return `$${fmt.format(lowUsd)}–$${fmt.format(highUsd)}`;
}
