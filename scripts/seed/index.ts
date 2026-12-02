import { connectToDatabase, disconnectFromDatabase } from "@/lib/db";
import { buildFallbackSearchIndex } from "@/scripts/build-search-index";
import { loadLocalEnv } from "@/scripts/seed/load-env";
import {
  loadAndValidateSeedDirectory,
  summarizeSeedDataset,
  validateSeedCrossReferences,
} from "@/scripts/seed/loader";
import { upsertSeedDataset } from "@/scripts/seed/upsert";

async function main(): Promise<void> {
  const isDryRun = process.argv.includes("--dry-run");
  const dataset = loadAndValidateSeedDirectory();

  if (isDryRun) {
    validateSeedCrossReferences(dataset);
    const summary = summarizeSeedDataset(dataset);
    const total = Object.values(summary).reduce((acc, n) => acc + n, 0);
    console.log("Seed dry-run passed (no database writes):", summary, `(total: ${total})`);
    return;
  }

  loadLocalEnv();
  await connectToDatabase();

  try {
    const summary = await upsertSeedDataset(dataset);
    const total = Object.values(summary).reduce((acc, n) => acc + n, 0);
    console.log("Seed completed idempotently:", summary, `(total: ${total})`);
  } finally {
    await disconnectFromDatabase();
  }

  const fallback = await buildFallbackSearchIndex();
  console.log(
    `Updated Fuse.js fallback index (${fallback.documents.length} docs from ${fallback.source}).`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
