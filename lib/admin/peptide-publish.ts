import {
  costToChecklistInput,
  peptideToChecklistInput,
  perVialToChecklistInput,
} from "@/lib/admin/checklist-mappers";
import {
  runPrePublishChecklist,
  type PrePublishCheckItem,
  type PrePublishChecklistOptions,
  type PrePublishChecklistResult,
} from "@/lib/admin/pre-publish";
import type { PeptideInput } from "@/lib/schemas/index";

/**
 * Checks the extra pages a peptide can carry: the cost explainer (if it has
 * copy) and each per-vial entry that is set to published. Findings get a
 * prefix, so the admin can see which page is blocking. Review status is left
 * to the profile check.
 */
export function checkPeptideExtraPages(
  data: Partial<PeptideInput>,
  options: PrePublishChecklistOptions = {},
): PrePublishCheckItem[] {
  const extra: PrePublishCheckItem[] = [];

  const addChecks = (
    prefix: string,
    result: PrePublishChecklistResult,
  ): void => {
    for (const check of result.checks) {
      if (check.id === "medical-review") continue;
      extra.push({ ...check, label: `${prefix}: ${check.label}` });
    }
  };

  if (data.costNotes?.trim()) {
    addChecks(
      "Cost page",
      runPrePublishChecklist(costToChecklistInput(data), options),
    );
  }

  for (const entry of data.perVialNotes ?? []) {
    if (entry.status !== "published") continue;
    addChecks(
      `${entry.vialMg} mg page`,
      runPrePublishChecklist(perVialToChecklistInput(data, entry), options),
    );
  }

  return extra;
}

/** The full checklist for publishing a peptide: the profile page plus its extra pages. */
export function runPeptidePublishChecklist(
  data: Partial<PeptideInput>,
  options: PrePublishChecklistOptions = {},
): PrePublishChecklistResult {
  const profile = runPrePublishChecklist(peptideToChecklistInput(data), options);
  const checks = [...profile.checks, ...checkPeptideExtraPages(data, options)];
  const blockers = checks.filter((check) => check.status === "fail");
  const warnings = checks.filter((check) => check.status === "warning");
  return {
    canPublish: blockers.length === 0,
    checks,
    blockers,
    warnings,
    wordCount: profile.wordCount,
  };
}
