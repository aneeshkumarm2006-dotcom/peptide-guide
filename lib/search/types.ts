import type { EvidenceGrade, LegalStatus, PostType } from "@/lib/schemas/index";

export type SearchEntityType = "peptide" | "glossary" | "post";

export interface SearchIndexDocument {
  type: SearchEntityType;
  slug: string;
  title: string;
  aliases: string[];
  subtitle: string;
  href: string;
  category?: string;
  evidenceGrade?: EvidenceGrade;
  legalStatus?: LegalStatus;
  postType?: PostType;
}

export interface SearchResultItem extends SearchIndexDocument {
  score: number;
}

export interface SearchFallbackIndex {
  generatedAt: string;
  source: "mongodb" | "content-seed";
  documents: SearchIndexDocument[];
}

export interface SearchResponsePayload {
  query: string;
  source: "atlas" | "fuse";
  results: SearchResultItem[];
}
