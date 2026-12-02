import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { PersonModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { serializePerson } from "@/lib/data/serializers";
import type { PersonDTO } from "@/lib/data/types";

export async function getPublishedPeople(
  roleFilter?: "author" | "reviewer",
): Promise<PersonDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.people);

  await connectToDatabase();
  const query: Record<string, unknown> = { status: "published" };
  if (roleFilter === "author") {
    query.role = { $in: ["author", "both"] };
  } else if (roleFilter === "reviewer") {
    query.role = { $in: ["reviewer", "both"] };
  }

  const docs = await PersonModel.find(query).sort({ name: 1 }).lean();
  return docs.map(serializePerson);
}

export async function getPersonBySlug(slug: string): Promise<PersonDTO | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.people, CACHE_TAGS.person(slug));

  await connectToDatabase();
  const doc = await PersonModel.findOne({ slug, status: "published" }).lean();
  if (!doc) return null;
  return serializePerson(doc);
}
