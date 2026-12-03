import type {
  CountryNote,
  EvidenceGrade,
  FaqItemInput,
  HalfLifeData,
  ImageAsset,
  InteractionItem,
  LabelDose,
  LegalStatus,
  MixedShelfLife,
  PageCategory,
  PerVialNote,
  PersonRole,
  PostType,
  PriceRange,
  ReconstitutionPreset,
  RedirectCode,
  SideEffectItem,
  StudyDoseRange,
  StudyType,
} from "@/lib/schemas/index";

export interface PersonSummaryDTO {
  id: string;
  name: string;
  slug: string;
  role: PersonRole;
  credentials: string;
  jobTitle?: string;
  licenceNumber?: string;
  licenceLookupUrl?: string;
  photo: ImageAsset | null;
}

export interface PersonDTO extends PersonSummaryDTO {
  bio: string;
  conflicts: string;
  sample: boolean;
  updatedAt: string;
}

export interface StudyDTO {
  id: string;
  title: string;
  slug: string;
  shortName?: string;
  authors?: string;
  journal?: string;
  year: number;
  type: StudyType;
  sampleSize: string;
  finding: string;
  pmid: string | null;
  doi: string | null;
  url?: string;
  sample: boolean;
}

export interface RegulatoryChangeLogDTO {
  date: string;
  field: string;
  from: string;
  to: string;
  sourceUrl: string;
  summary?: string;
}

export interface RegulatoryEntryDTO {
  id: string;
  slug: string;
  peptideId: string;
  peptideSlug: string;
  peptideName: string;
  evidenceGrade: EvidenceGrade;
  legalStatus: LegalStatus;
  fdaStatus: string;
  approvedBrands: string[];
  compounding503A: string;
  compounding503B: string;
  compoundingSummary: string;
  rxRequired: boolean;
  wadaStatus: string;
  countryNotes: CountryNote[];
  sourceUrl: string;
  sourceTitle?: string;
  checkedDate: string;
  changeLog: RegulatoryChangeLogDTO[];
  sample: boolean;
  updatedAt: string;
}

export interface PeptideSummaryDTO {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
  category: string;
  isPeptide: boolean;
  chemicalClass?: string;
  summary: string;
  evidenceGrade: EvidenceGrade;
  legalStatus: LegalStatus;
  routes: string[];
  halfLife: string;
  wadaStatus: string;
  rxRequired: boolean;
  popularRank: number | null;
  sample: boolean;
  updatedAt: string;
}

export interface PeptideCalculatorPresetDTO {
  slug: string;
  name: string;
  category: string;
  legalStatus: LegalStatus;
  vialMg: number;
  waterMl: number;
  targetDoseMcg: number;
  syringeType: ReconstitutionPreset["syringeType"];
  notes?: string;
}

export interface GoalRefDTO {
  id: string;
  name: string;
  slug: string;
}

export interface PeptideDetailDTO extends PeptideSummaryDTO {
  metaDescription?: string;
  keyTakeaways: string[];
  mechanism: string;
  body: string;
  evidenceSummary?: string;
  storageDry: string;
  storageMixed: string;
  reconstitutionPreset: ReconstitutionPreset | null;
  labelDoses: LabelDose[];
  studyDoseRanges: StudyDoseRange[];
  sideEffects: SideEffectItem[];
  contraindications: string[];
  interactions: InteractionItem[];
  regulatoryEntry: RegulatoryEntryDTO | null;
  priceRanges: PriceRange[];
  priceCheckedDate: string | null;
  /** Markdown for the cost explainer; the cost page exists only when this is filled in. */
  costNotes?: string;
  costMetaDescription?: string;
  halfLifeData: HalfLifeData | null;
  mixedShelfLife: MixedShelfLife[];
  perVialNotes: PerVialNote[];
  legalAccessSummary?: string;
  goals: GoalRefDTO[];
  relatedPeptides: PeptideSummaryDTO[];
  studies: StudyDTO[];
  faqs: FaqItemInput[];
  author: PersonSummaryDTO | null;
  reviewer: PersonSummaryDTO | null;
  lastReviewed: string | null;
  createdAt: string;
}

/** One published per-vial reconstitution page. */
export interface PerVialPageSummaryDTO {
  /** URL segment after `/tools/reconstitution-calculator/`. */
  slug: string;
  peptideSlug: string;
  peptideName: string;
  legalStatus: LegalStatus;
  vialMg: number;
}

export interface PerVialPageDTO extends PerVialPageSummaryDTO {
  peptide: PeptideDetailDTO;
  note: PerVialNote;
}

/** A peptide with a cited half-life, for the half-life tool. */
export interface HalfLifeToolEntryDTO {
  slug: string;
  name: string;
  legalStatus: LegalStatus;
  halfLifeText: string;
  data: HalfLifeData;
}

/** A peptide with cited storage limits after mixing, for the shelf-life tool. */
export interface ShelfLifeToolEntryDTO {
  slug: string;
  name: string;
  legalStatus: LegalStatus;
  limits: MixedShelfLife[];
}

/** A peptide with a published cost explainer. */
export interface CostExplainerSummaryDTO {
  slug: string;
  name: string;
  category: string;
  legalStatus: LegalStatus;
  priceCheckedDate: string | null;
}

export interface GoalSummaryDTO {
  id: string;
  name: string;
  slug: string;
  intro: string;
  displayOrder: number;
  peptideCount: number;
  sample: boolean;
  updatedAt: string;
}

export interface GoalPeptideRowDTO extends PeptideSummaryDTO {
  priceRanges: PriceRange[];
  priceCheckedDate: string | null;
  reconstitutionPreset: ReconstitutionPreset | null;
  studies: StudyDTO[];
}

export interface GoalDetailDTO extends GoalSummaryDTO {
  metaDescription?: string;
  body: string;
  peptides: GoalPeptideRowDTO[];
  relatedGoals: GoalRefDTO[];
  faqs: FaqItemInput[];
  author: PersonSummaryDTO | null;
  reviewer: PersonSummaryDTO | null;
  lastReviewed: string | null;
}

export interface ComparisonSummaryDTO {
  id: string;
  title: string;
  slug: string;
  verdictSummary: string;
  peptideA: PeptideSummaryDTO;
  peptideB: PeptideSummaryDTO;
  sample: boolean;
  updatedAt: string;
}

export interface ComparisonDetailDTO extends ComparisonSummaryDTO {
  peptideA: PeptideDetailDTO;
  peptideB: PeptideDetailDTO;
  metaDescription?: string;
  body: string;
  faqs: FaqItemInput[];
  relatedComparisons: Array<{ id: string; title: string; slug: string }>;
  author: PersonSummaryDTO | null;
  reviewer: PersonSummaryDTO | null;
  lastReviewed: string | null;
}

export interface BlendComponentDTO {
  peptide: PeptideSummaryDTO;
  mg: number;
}

export interface BlendSummaryDTO {
  id: string;
  name: string;
  slug: string;
  summary: string;
  commonVialSizes: string[];
  components: BlendComponentDTO[];
  sample: boolean;
  updatedAt: string;
}

export interface BlendDetailDTO extends BlendSummaryDTO {
  metaDescription?: string;
  notes: string;
  /** Plain text on what is known about the combination; empty when nothing is. */
  combinationEvidence?: string;
  /** Studies that tested the combination itself. */
  studies: StudyDTO[];
  /** Components that were dropped because their peptide page is not published. */
  hiddenComponentCount: number;
  faqs: FaqItemInput[];
  author: PersonSummaryDTO | null;
  reviewer: PersonSummaryDTO | null;
  lastReviewed: string | null;
}

export interface GlossaryTermSummaryDTO {
  id: string;
  term: string;
  slug: string;
  aka: string[];
  definition: string;
  sample: boolean;
  updatedAt: string;
}

export interface GlossaryTermDetailDTO extends GlossaryTermSummaryDTO {
  metaDescription?: string;
  body: string;
  workedExample?: string;
  related: GlossaryTermSummaryDTO[];
  faqs: FaqItemInput[];
  author: PersonSummaryDTO | null;
  reviewer: PersonSummaryDTO | null;
  lastReviewed: string | null;
}

export interface PostSummaryDTO {
  id: string;
  title: string;
  slug: string;
  type: PostType;
  dek: string;
  coverImage: ImageAsset | null;
  publishedAt: string | null;
  updatedAt: string;
  author: PersonSummaryDTO | null;
  reviewer: PersonSummaryDTO | null;
  lastReviewed: string | null;
  readingTimeMinutes: number;
  sample: boolean;
}

export interface PostDetailDTO extends PostSummaryDTO {
  metaDescription?: string;
  keyTakeaways: string[];
  body: string;
  relatedPeptides: PeptideSummaryDTO[];
  relatedPosts: Array<{
    id: string;
    title: string;
    slug: string;
    type: PostType;
    dek: string;
  }>;
  faqs: FaqItemInput[];
  studies: StudyDTO[];
}

export interface PersonContributionDTO {
  kind: "peptide" | "goal" | "comparison" | "glossary" | "guide" | "news";
  kindLabel: string;
  title: string;
  slug: string;
  href: string;
  date: string | null;
}

export interface SitePageDTO {
  id: string;
  title: string;
  slug: string;
  eyebrow?: string;
  subtitle: string;
  metaDescription?: string;
  category: PageCategory;
  body: string;
  faqs: FaqItemInput[];
  sample: boolean;
  updatedAt: string;
}

export interface CorrectionDTO {
  id: string;
  slug: string;
  page: string;
  pageTitle?: string;
  date: string;
  summary: string;
  sample: boolean;
  updatedAt: string;
}

export interface RedirectRuleDTO {
  from: string;
  to: string;
  code: RedirectCode;
}

export interface AutoLinkEntry {
  type: "peptide" | "glossary";
  slug: string;
  label: string;
  phrases: string[];
  href: string;
}

export interface SiteStatsDTO {
  totalPeptides: number;
  totalGoals: number;
  totalGlossaryTerms: number;
  totalGuides: number;
  totalNews: number;
  totalComparisons: number;
  legalStatusCounts: Record<LegalStatus, number>;
  evidenceGradeCounts: Record<EvidenceGrade, number>;
  peptideCountsByGoal: Record<string, number>;
  latestRegulatoryCheckedDate: string | null;
  latestUpdatedAt: string | null;
}
