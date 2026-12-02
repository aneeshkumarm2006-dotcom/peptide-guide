import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { CorrectionModel } from "@/lib/models/index";
import "@/lib/models/index";
import { CACHE_TAGS } from "@/lib/data/tags";
import { serializeCorrection } from "@/lib/data/serializers";
import type { CorrectionDTO } from "@/lib/data/types";

export async function getPublishedCorrections(): Promise<CorrectionDTO[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.corrections);

  await connectToDatabase();
  const docs = await CorrectionModel.find({ status: "published" })
    .sort({ date: -1 })
    .lean();

  return docs.map(serializeCorrection);
}
