import { writeFileSync } from "node:fs";
import path from "node:path";
import { connectToDatabase, disconnectFromDatabase } from "@/lib/db";
import {
  GlossaryTermModel,
  PeptideModel,
  PostModel,
} from "@/lib/models/index";
import type {
  SearchFallbackIndex,
  SearchIndexDocument,
} from "@/lib/search/types";
import { loadLocalEnv } from "@/scripts/seed/load-env";
import { loadAndValidateSeedDirectory } from "@/scripts/seed/loader";

const OUTPUT_PATH = path.join(
  process.cwd(),
  "lib",
  "search",
  "fallback-index.json",
);

async function buildFromMongo(): Promise<SearchIndexDocument[]> {
  await connectToDatabase();

  const [peptides, terms, posts] = await Promise.all([
    PeptideModel.find({ status: "published" })
      .select({
        slug: 1,
        name: 1,
        aliases: 1,
        summary: 1,
        category: 1,
        evidenceGrade: 1,
        legalStatus: 1,
        _id: 0,
      })
      .sort({ name: 1 })
      .lean(),
    GlossaryTermModel.find({ status: "published" })
      .select({ slug: 1, term: 1, aka: 1, definition: 1, _id: 0 })
      .sort({ term: 1 })
      .lean(),
    PostModel.find({ status: "published" })
      .select({ slug: 1, title: 1, type: 1, dek: 1, _id: 0 })
      .sort({ title: 1 })
      .lean(),
  ]);

  return [
    ...peptides.map((item) => ({
      type: "peptide" as const,
      slug: item.slug,
      title: item.name,
      aliases: item.aliases ?? [],
      subtitle: item.summary,
      href: `/peptides/${item.slug}`,
      category: item.category,
      evidenceGrade: item.evidenceGrade,
      legalStatus: item.legalStatus,
    })),
    ...terms.map((item) => ({
      type: "glossary" as const,
      slug: item.slug,
      title: item.term,
      aliases: item.aka ?? [],
      subtitle: item.definition,
      href: `/glossary/${item.slug}`,
    })),
    ...posts.map((item) => ({
      type: "post" as const,
      slug: item.slug,
      title: item.title,
      aliases: [],
      subtitle: item.dek,
      href: item.type === "news" ? `/news/${item.slug}` : `/guides/${item.slug}`,
      postType: item.type,
    })),
  ];
}

function buildFromSeedFiles(): SearchIndexDocument[] {
  const dataset = loadAndValidateSeedDirectory();
  return [
    ...dataset.peptides
      .filter(({ data }) => data.status === "published")
      .map(({ data }) => ({
        type: "peptide" as const,
        slug: data.slug,
        title: data.name,
        aliases: data.aliases,
        subtitle: data.summary,
        href: `/peptides/${data.slug}`,
        category: data.category,
        evidenceGrade: data.evidenceGrade,
        legalStatus: data.legalStatus,
      })),
    ...dataset.glossary
      .filter(({ data }) => data.status === "published")
      .map(({ data }) => ({
        type: "glossary" as const,
        slug: data.slug,
        title: data.term,
        aliases: data.aka,
        subtitle: data.definition,
        href: `/glossary/${data.slug}`,
      })),
    ...dataset.posts
      .filter(({ data }) => data.status === "published")
      .map(({ data }) => ({
        type: "post" as const,
        slug: data.slug,
        title: data.title,
        aliases: [],
        subtitle: data.dek,
        href:
          data.type === "news" ? `/news/${data.slug}` : `/guides/${data.slug}`,
        postType: data.type,
      })),
  ];
}

/**
 * Generates `lib/search/fallback-index.json` at build time (or during seed)
 * for Fuse.js fallback when Atlas Search is unreachable.
 */
export async function buildFallbackSearchIndex(): Promise<SearchFallbackIndex> {
  let documents: SearchIndexDocument[];
  let source: "mongodb" | "content-seed";

  if (process.env.MONGODB_URI) {
    try {
      documents = await buildFromMongo();
      source = "mongodb";
    } catch {
      documents = buildFromSeedFiles();
      source = "content-seed";
    } finally {
      await disconnectFromDatabase();
    }
  } else {
    documents = buildFromSeedFiles();
    source = "content-seed";
  }

  const payload: SearchFallbackIndex = {
    generatedAt: new Date().toISOString(),
    source,
    documents,
  };

  writeFileSync(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  return payload;
}

async function main(): Promise<void> {
  loadLocalEnv();
  const payload = await buildFallbackSearchIndex();
  console.log(
    `Built Fuse.js fallback index (${payload.documents.length} docs from ${payload.source}) -> lib/search/fallback-index.json`,
  );
}

const isDirectRun =
  typeof process.argv[1] === "string" &&
  process.argv[1].replace(/\\/g, "/").endsWith("scripts/build-search-index.ts");

if (isDirectRun) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
