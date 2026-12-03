/**
 * Editable copy-lint lists derived from GEMINI.md §8 and PRD §9.
 *
 * Update `BANNED_AI_PHRASES` directly to add or tune disallowed AI phrasing.
 */

export type BannedPhraseEntry =
  | string
  | {
      label: string;
      pattern: RegExp;
    };

/**
 * Single editable list of every banned AI word and phrase from GEMINI.md §8.
 * Plain strings are compiled as case-insensitive whole-word/phrase patterns
 * (supporting straight/curly apostrophes and flexible hyphen/space variants).
 * Object entries handle multi-part templates or targeted inflections.
 */
export const BANNED_AI_PHRASES: readonly BannedPhraseEntry[] = [
  // Banned single words (with targeted inflections where unambiguous)
  { label: "delve", pattern: /\bdelv(?:e|es|ed|ing)\b/gi },
  "tapestry",
  "landscape",
  { label: "navigate", pattern: /\bnavigat(?:e|es|ed|ing)\b/gi },
  "realm",
  { label: "unlock", pattern: /\bunlock(?:s|ed|ing)?\b/gi },
  { label: "unleash", pattern: /\bunleash(?:es|ed|ing)?\b/gi },
  "game-changer",
  { label: "revolutionize", pattern: /\brevolutioni[sz](?:e|es|ed|ing)\b/gi },
  "cutting-edge",
  "robust",
  { label: "seamless", pattern: /\bseamless(?:ly)?\b/gi },
  "holistic",
  { label: "empower", pattern: /\bempower(?:s|ed|ing)?\b/gi },
  // Intentionally excludes "elevated" (common clinical term, e.g. elevated liver enzymes).
  { label: "elevate", pattern: /\belevat(?:e|es|ing)\b/gi },
  { label: "embark", pattern: /\bembark(?:s|ed|ing)?\b/gi },
  "journey",
  "testament",
  "pivotal",
  "crucial",
  "vital",
  "paramount",
  "multifaceted",
  "intricate",
  "nuanced",
  "furthermore",
  "moreover",
  "additionally",

  // Banned phrases
  "it's important to note",
  "it is important to note",
  "it's worth noting",
  "it is worth noting",
  "in today's world",
  "in the ever-evolving",
  "when it comes to",
  {
    label: "whether you're X or Y",
    pattern: /\bwhether\s+you(?:'|’|\s+a)re\b[^.!?\n]{1,100}\bor\b/gi,
  },
  {
    label: "not only… but also",
    pattern: /\bnot\s+only\b[^.!?\n]{1,140}\bbut\s+also\b/gi,
  },
  "in conclusion",
  "in summary",
  "let's dive in",
  "let us dive in",
  "look no further",
];

/** Cure or guarantee language prohibited by PRD §9 and GEMINI.md §8. */
export const CURE_OR_GUARANTEE_TERMS: readonly BannedPhraseEntry[] = [
  { label: "cures", pattern: /\bcur(?:es|ing)\b/gi },
  "guaranteed",
  "proven to",
  { label: "miracle", pattern: /\bmirac(?:le|les|ulous)\b/gi },
];

/** Where-to-buy and commercial wording prohibited by PRD §9 / D9. */
export const WHERE_TO_BUY_TERMS: readonly BannedPhraseEntry[] = [
  { label: "buy", pattern: /\bbuy(?:ing)?\b/gi },
  "order online",
  { label: "vendor", pattern: /\bvendors?\b/gi },
  { label: "supplier", pattern: /\bsuppliers?\b/gi },
  { label: "coupon", pattern: /\bcoupons?\b/gi },
  { label: "discount code", pattern: /\bdiscount\s+codes?\b/gi },
];

/**
 * Allowed outbound source domains (matched as exact hostname or subdomain `*.domain`).
 * Only peer-reviewed literature, regulators, drug-label databases, and official bodies.
 */
export const ALLOWED_SOURCE_DOMAINS: readonly string[] = [
  // PubMed, NIH, Europe PMC, DOI
  "pubmed.ncbi.nlm.nih.gov",
  "nih.gov",
  "doi.org",
  "europepmc.org",
  "ebi.ac.uk",
  "clinicaltrials.gov",
  "medlineplus.gov",

  // Regulators and public health bodies
  "fda.gov",
  "hhs.gov",
  "dea.gov",
  "cdc.gov",
  "federalregister.gov",
  "regulations.gov",
  "govinfo.gov",
  "ema.europa.eu",
  "who.int",
  "wada-ama.org",
  "gov.uk",
  "mhra.gov.uk",
  "canada.ca",
  "tga.gov.au",
  "medsafe.govt.nz",

  // Public price data (non-seller sources for cost explainers)
  "medicaid.gov",
  "cms.gov",

  // Peer-reviewed medical & scientific journals / publishers
  "cochrane.org",
  "cochranelibrary.com",
  "nejm.org",
  "thelancet.com",
  "jamanetwork.com",
  "bmj.com",
  "nature.com",
  "sciencedirect.com",
  "springer.com",
  "springeropen.com",
  "biomedcentral.com",
  "wiley.com",
  "oup.com",
  "endocrine.org",
  "diabetesjournals.org",
  "ahajournals.org",
  "cell.com",
  "science.org",
  "plos.org",
  "frontiersin.org",
  "mdpi.com",
  "tandfonline.com",
  "sagepub.com",
  "karger.com",
  "annualreviews.org",
  "aacrjournals.org",
  "jci.org",
  "pnas.org",
];

/**
 * Case-sensitive region abbreviations and capitalized demonyms that collide with
 * common lowercase English words ("us", "polish").
 */
export const COUNTRY_REGION_CASE_SENSITIVE: readonly BannedPhraseEntry[] = [
  { label: "US", pattern: /\bUS\b/g },
  { label: "U.S.", pattern: /\bU\.S\.(?=$|[\s,.;:!?)\]'"])/g },
  { label: "U.S.A.", pattern: /\bU\.S\.A\.(?=$|[\s,.;:!?)\]'"])/g },
  { label: "USA", pattern: /\bUSA\b/g },
  { label: "UK", pattern: /\bUK\b/g },
  { label: "U.K.", pattern: /\bU\.K\.(?=$|[\s,.;:!?)\]'"])/g },
  { label: "EU", pattern: /\bEU\b/g },
  { label: "E.U.", pattern: /\bE\.U\.(?=$|[\s,.;:!?)\]'"])/g },
  { label: "Polish", pattern: /\bPolish\b/g },
];

/**
 * Case-insensitive Western country names, region names, and demonyms disallowed
 * in public body copy (D7 / GEMINI.md §8). Exempt inside citation titles and source names.
 */
export const COUNTRY_REGION_CASE_INSENSITIVE: readonly string[] = [
  "United States of America",
  "United States",
  "America",
  "American",
  "Americans",
  "United Kingdom",
  "Great Britain",
  "Britain",
  "British",
  "Briton",
  "Britons",
  "England",
  "Scotland",
  "Scottish",
  "Wales",
  "Welsh",
  "Northern Ireland",
  "Canada",
  "Canadian",
  "Canadians",
  "Australia",
  "Australian",
  "Australians",
  "New Zealand",
  "New Zealander",
  "New Zealanders",
  "European Union",
  "Europe",
  "European",
  "Europeans",
  "North America",
  "North American",
  "Western Europe",
  "Western European",
  "Ireland",
  "Irish",
  "Germany",
  "German",
  "Germans",
  "France",
  "French",
  "Italy",
  "Italian",
  "Italians",
  "Spain",
  "Spanish",
  "Netherlands",
  "Dutch",
  "Belgium",
  "Belgian",
  "Belgians",
  "Switzerland",
  "Swiss",
  "Austria",
  "Austrian",
  "Austrians",
  "Sweden",
  "Swedish",
  "Norway",
  "Norwegian",
  "Norwegians",
  "Denmark",
  "Danish",
  "Finland",
  "Finnish",
  "Portugal",
  "Portuguese",
  "Poland",
  "Greece",
  "Czechia",
  "Czech Republic",
  "Iceland",
  "Icelandic",
  "Luxembourg",
];
