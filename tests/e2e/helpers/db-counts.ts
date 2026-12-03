import mongoose from "mongoose";
import { loadLocalEnv } from "@/scripts/seed/load-env";
import {
  GoalModel,
  PeptideModel,
  RegulatoryEntryModel,
} from "@/lib/models/index";
import {
  LEGAL_STATUSES,
  LEGAL_STATUS_PRIORITY,
  type EvidenceGrade,
  type LegalStatus,
} from "@/lib/schemas/index";

loadLocalEnv();

export interface E2ePeptideRecord {
  id: string;
  slug: string;
  name: string;
  aliases: string[];
  category: string;
  evidenceGrade: EvidenceGrade;
  legalStatus: LegalStatus;
  reconstitutionPreset: {
    vialMg: number;
    waterMl: number;
    targetDoseMcg: number;
    syringeType: "U-100" | "U-50" | "U-30";
  } | null;
}

export interface E2eGoalRecord {
  slug: string;
  name: string;
  publishedPeptides: E2ePeptideRecord[];
  sortedLegalStatuses: LegalStatus[];
}

export interface E2ePublishedDbSnapshot {
  peptides: E2ePeptideRecord[];
  peptidesBySlug: Record<string, E2ePeptideRecord>;
  goals: E2eGoalRecord[];
  goalsBySlug: Record<string, E2eGoalRecord>;
  regulatoryCounts: Record<LegalStatus, number>;
  trackerRegulatoryCounts: Record<LegalStatus, number>;
}

/**
 * Reads published counts and metadata directly from MongoDB using an isolated
 * connection so E2E specs stay count-agnostic across content batches without
 * interfering with any test-scoped default Mongoose connection.
 */
export async function readPublishedDbSnapshot(): Promise<E2ePublishedDbSnapshot> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is required to compute dynamic expected counts for E2E tests.",
    );
  }

  const conn = await mongoose.createConnection(uri).asPromise();
  try {
    const db = conn.db;
    if (!db) {
      throw new Error("MongoDB connection did not expose a database handle.");
    }

    const [rawPeptides, rawGoals, rawRegulatory] = await Promise.all([
      db
        .collection(PeptideModel.collection.name)
        .find({ status: "published" })
        .project({
          _id: 1,
          slug: 1,
          name: 1,
          aliases: 1,
          category: 1,
          evidenceGrade: 1,
          legalStatus: 1,
          reconstitutionPreset: 1,
        })
        .toArray(),
      db
        .collection(GoalModel.collection.name)
        .find({ status: "published" })
        .project({
          _id: 1,
          slug: 1,
          name: 1,
          peptides: 1,
          displayOrder: 1,
        })
        .sort({ displayOrder: 1, name: 1 })
        .toArray(),
      db
        .collection(RegulatoryEntryModel.collection.name)
        .find({ status: "published" })
        .project({
          _id: 1,
          peptide: 1,
          legalStatus: 1,
        })
        .toArray(),
    ]);

    const peptides: E2ePeptideRecord[] = rawPeptides.map((doc) => ({
      id: String(doc._id),
      slug: String(doc.slug),
      name: String(doc.name),
      aliases: Array.isArray(doc.aliases) ? doc.aliases.map(String) : [],
      category: String(doc.category),
      evidenceGrade: doc.evidenceGrade as EvidenceGrade,
      legalStatus: doc.legalStatus as LegalStatus,
      reconstitutionPreset:
        doc.reconstitutionPreset && typeof doc.reconstitutionPreset === "object"
          ? {
              vialMg: Number(doc.reconstitutionPreset.vialMg),
              waterMl: Number(doc.reconstitutionPreset.waterMl),
              targetDoseMcg: Number(doc.reconstitutionPreset.targetDoseMcg),
              syringeType: doc.reconstitutionPreset.syringeType as
                | "U-100"
                | "U-50"
                | "U-30",
            }
          : null,
    }));

    const peptidesById = new Map(peptides.map((p) => [p.id, p]));
    const peptidesBySlug: Record<string, E2ePeptideRecord> = {};
    for (const p of peptides) {
      peptidesBySlug[p.slug] = p;
    }

    const goals: E2eGoalRecord[] = rawGoals.map((doc) => {
      const seen = new Set<string>();
      const publishedPeptides: E2ePeptideRecord[] = [];
      for (const ref of Array.isArray(doc.peptides) ? doc.peptides : []) {
        const id = String(ref);
        if (seen.has(id)) continue;
        const match = peptidesById.get(id);
        if (match) {
          seen.add(id);
          publishedPeptides.push(match);
        }
      }
      const sorted = [...publishedPeptides].sort(
        (a, b) =>
          LEGAL_STATUS_PRIORITY[a.legalStatus] -
          LEGAL_STATUS_PRIORITY[b.legalStatus],
      );
      return {
        slug: String(doc.slug),
        name: String(doc.name),
        publishedPeptides: sorted,
        sortedLegalStatuses: sorted.map((p) => p.legalStatus),
      };
    });

    const goalsBySlug: Record<string, E2eGoalRecord> = {};
    for (const g of goals) {
      goalsBySlug[g.slug] = g;
    }

    const emptyCounts = () =>
      Object.fromEntries(LEGAL_STATUSES.map((s) => [s, 0])) as Record<
        LegalStatus,
        number
      >;

    const regulatoryCounts = emptyCounts();
    const trackerRegulatoryCounts = emptyCounts();

    const statusSource =
      rawRegulatory.length > 0
        ? rawRegulatory.map((r) => ({
            legalStatus: r.legalStatus as LegalStatus,
            peptideId: r.peptide ? String(r.peptide) : null,
          }))
        : peptides.map((p) => ({
            legalStatus: p.legalStatus,
            peptideId: p.id,
          }));

    for (const entry of statusSource) {
      regulatoryCounts[entry.legalStatus] += 1;
      if (entry.peptideId && peptidesById.has(entry.peptideId)) {
        trackerRegulatoryCounts[entry.legalStatus] += 1;
      }
    }

    return {
      peptides,
      peptidesBySlug,
      goals,
      goalsBySlug,
      regulatoryCounts,
      trackerRegulatoryCounts,
    };
  } finally {
    await conn.close();
  }
}
