import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { PeptideModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { sortPeptidesApprovedFirst } from "@/lib/data/formatters";
import type { CheckerPeptide } from "@/lib/interactions/checker";

export interface InteractionCheckerDataDTO {
  peptides: CheckerPeptide[];
  /** Interaction rows left out because they have no citation yet. */
  hiddenUncitedCount: number;
}

/**
 * Published peptides with the cited interaction rows from their records. A row
 * with no citation is counted but never returned: the checker shows only
 * documented, sourced interactions.
 */
export async function getInteractionCheckerData(): Promise<InteractionCheckerDataDTO> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.peptides);

  await connectToDatabase();
  const docs = await PeptideModel.find({ status: "published" })
    .select({ slug: 1, name: 1, legalStatus: 1, interactions: 1 })
    .sort({ name: 1 })
    .lean();

  let hiddenUncitedCount = 0;
  const peptides: CheckerPeptide[] = docs.map((doc) => {
    const interactions: CheckerPeptide["interactions"] = [];
    for (const row of doc.interactions ?? []) {
      const citation = row.citation?.trim();
      if (!citation) {
        hiddenUncitedCount += 1;
        continue;
      }
      interactions.push({
        substance: row.substance,
        severity: row.severity,
        mechanism: row.mechanism,
        citation,
      });
    }
    return {
      slug: doc.slug,
      name: doc.name,
      legalStatus: doc.legalStatus,
      interactions,
    };
  });

  // Mongo sorts by code point, so "SS-31" lands before "Semaglutide"; sort by name here instead.
  peptides.sort((a, b) => a.name.localeCompare(b.name));
  return { peptides: sortPeptidesApprovedFirst(peptides), hiddenUncitedCount };
}
