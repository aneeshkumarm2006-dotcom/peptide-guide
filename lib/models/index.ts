import type { Model } from "mongoose";
import { PeptideModel } from "@/lib/models/peptide";
import { BlendModel } from "@/lib/models/blend";
import { GoalModel } from "@/lib/models/goal";
import { ComparisonModel } from "@/lib/models/comparison";
import { StudyModel } from "@/lib/models/study";
import { RegulatoryEntryModel } from "@/lib/models/regulatory-entry";
import { PersonModel } from "@/lib/models/person";
import { GlossaryTermModel } from "@/lib/models/glossary-term";
import { PostModel } from "@/lib/models/post";
import { SitePageModel } from "@/lib/models/page";
import { AlternativeModel } from "@/lib/models/alternative";
import {
  AdminModel,
  CorrectionModel,
  MessageModel,
  RateLimitModel,
  RedirectModel,
  SubscriberModel,
} from "@/lib/models/operations";

export * from "@/lib/models/peptide";
export * from "@/lib/models/blend";
export * from "@/lib/models/goal";
export * from "@/lib/models/comparison";
export * from "@/lib/models/study";
export * from "@/lib/models/regulatory-entry";
export * from "@/lib/models/person";
export * from "@/lib/models/glossary-term";
export * from "@/lib/models/post";
export * from "@/lib/models/page";
export * from "@/lib/models/alternative";
export * from "@/lib/models/operations";

/** All 14 primary collections + TTL rate-limit collection, used to ensure indexes. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous Mongoose model array for index synchronization
export const ALL_MODELS: readonly Model<any>[] = [
  PeptideModel,
  BlendModel,
  GoalModel,
  ComparisonModel,
  StudyModel,
  RegulatoryEntryModel,
  PersonModel,
  GlossaryTermModel,
  PostModel,
  SitePageModel,
  AlternativeModel,
  CorrectionModel,
  MessageModel,
  SubscriberModel,
  AdminModel,
  RedirectModel,
  RateLimitModel,
];

export async function ensureAllModelIndexes(): Promise<void> {
  await Promise.all(ALL_MODELS.map((model) => model.createIndexes()));
}
