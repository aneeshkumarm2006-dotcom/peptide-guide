import { connectToDatabase, disconnectFromDatabase } from "@/lib/db";
import atlasIndexConfig from "@/lib/search/atlas-index.json";
import { loadLocalEnv } from "@/scripts/seed/load-env";

interface SearchIndexStatusDoc {
  name?: string;
  status?: string;
  queryable?: boolean;
}

async function waitForIndexReady(
  collection: {
    listSearchIndexes: (name: string) => { toArray: () => Promise<SearchIndexStatusDoc[]> };
  },
  indexName: string,
  collectionName: string,
): Promise<void> {
  for (let attempt = 0; attempt < 45; attempt += 1) {
    const list = await collection.listSearchIndexes(indexName).toArray();
    const current = list.find((item) => item.name === indexName);
    if (current?.queryable || current?.status === "READY") {
      console.log(`Atlas Search index "${indexName}" on "${collectionName}" is READY.`);
      return;
    }
    if (current?.status === "FAILED") {
      throw new Error(
        `Atlas Search index "${indexName}" on "${collectionName}" entered FAILED state.`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  console.warn(
    `Timed out waiting for "${indexName}" on "${collectionName}" to report READY; it may still be building.`,
  );
}

/**
 * Creates or updates the Atlas Search autocomplete indexes defined in
 * `lib/search/atlas-index.json` on the target MongoDB Atlas / atlas-local cluster.
 */
export async function setupAtlasSearchIndexes(): Promise<void> {
  const mongooseInstance = await connectToDatabase();
  const db = mongooseInstance.connection.db;
  if (!db) {
    throw new Error("MongoDB native db handle unavailable after connect");
  }

  for (const spec of atlasIndexConfig.indexes) {
    // Ensure collection exists before creating a search index on it.
    const existingCollections = await db
      .listCollections({ name: spec.collection })
      .toArray();
    if (existingCollections.length === 0) {
      await db.createCollection(spec.collection);
    }

    const collection = db.collection(spec.collection);
    const existingIndexes = await collection
      .listSearchIndexes(spec.name)
      .toArray();

    if (existingIndexes.length === 0) {
      await collection.createSearchIndex({
        name: spec.name,
        type: spec.type,
        definition: spec.definition,
      });
      console.log(
        `Created Atlas Search index "${spec.name}" on "${spec.collection}".`,
      );
    } else {
      await collection.updateSearchIndex(spec.name, spec.definition);
      console.log(
        `Updated Atlas Search index "${spec.name}" on "${spec.collection}".`,
      );
    }

    await waitForIndexReady(collection, spec.name, spec.collection);
  }
}

async function main(): Promise<void> {
  loadLocalEnv();
  try {
    await setupAtlasSearchIndexes();
  } finally {
    await disconnectFromDatabase();
  }
}

const isDirectRun =
  typeof process.argv[1] === "string" &&
  process.argv[1].replace(/\\/g, "/").endsWith("scripts/setup-search-index.ts");

if (isDirectRun) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
