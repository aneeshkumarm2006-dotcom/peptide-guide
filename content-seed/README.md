# Content Seed Format (`content-seed/`)

This directory holds the source-of-truth seed documents for **My Peptide Guide**. Running `pnpm seed` validates every file against the shared Zod schemas in `lib/schemas/`, upserts documents idempotently into MongoDB, links cross-collection references by `slug`, and rebuilds the Fuse.js fallback search index.

If any file fails validation or references an unknown slug, `pnpm seed` exits non-zero and prints the exact file path and every schema error.

---

## Directory layout and file formats

Use **one file per document**. File names should match the document's `slug` (for redirects, use any descriptive filename ending in `.json`).

| Folder | Collection | Format | Long-text field |
| --- | --- | --- | --- |
| `peptides/*.md` | `peptides` | Markdown + YAML front matter | Markdown body → `body` |
| `blends/*.md` | `blends` | Markdown + YAML front matter | Markdown body → `notes` |
| `goals/*.md` | `goals` | Markdown + YAML front matter | Markdown body → `body` |
| `comparisons/*.md` | `comparisons` | Markdown + YAML front matter | Markdown body → `body` |
| `glossary/*.md` | `glossaryTerms` | Markdown + YAML front matter | Markdown body → `body` |
| `posts/*.md` | `posts` | Markdown + YAML front matter | Markdown body → `body` |
| `pages/*.md` | `pages` | Markdown + YAML front matter | Markdown body → `body` |
| `studies/*.json` | `studies` | JSON | — |
| `regulatory/*.json` | `regulatoryEntries` | JSON | — |
| `people/*.json` | `people` | JSON | — |
| `corrections/*.json` | `corrections` | JSON | — |
| `redirects/*.json` | `redirects` | JSON | — |

### Runtime-only collections (not seeded from files)

Four operational collections live in MongoDB and have Zod schemas + Mongoose models, but are populated by runtime actions rather than `content-seed/`:

- `messages` — contact and "Report an error" submissions (TTL index deletes records after 180 days).
- `subscribers` — newsletter sign-ups (`email` unique, `status: pending | confirmed | unsubscribed`, `confirmToken`, `unsubscribeToken`, `sourcePage`, `confirmedAt`, `unsubscribedAt`).
- `admins` — the single admin account created via `pnpm create-admin` (`email` unique, `passwordHash` argon2, `totpSecret`, `lastLoginAt`).
- `rateLimits` — IP/action rate-limit buckets with a TTL index on `expiresAt` (`expireAfterSeconds: 0`).

---

## Global rules for content writers

1. **Cross-document links use `slug` strings**, never MongoDB ObjectIds. The seed script resolves slugs to ObjectIds automatically.
2. **Sample documents:** temporary fixtures carry `sample: true`. Remove `sample: true` (or set `sample: false`) on final launch content.
3. **Medical reviewer (D2):** never invent a person. Until a real credentialed reviewer is contracted and has a `people/*.json` profile, set `reviewer: null` and `lastReviewed: null`.
4. **Evidence grades (D6):** `"A"`, `"B"`, `"C"`, or `"D"`.
5. **Legal status (D7):** `"approved"`, `"compoundable"`, `"research-only"`, or `"restricted"`. Name regulators inside regulatory data fields and cited sources only; keep public copy free of country names or region toggles.
6. **Dosing & commerce rules (D8, D9, PRD §9):** label doses for approved drugs, cited study doses for research compounds, calculators as maths only, no personal plans, no seller/clinic/pharmacy links or names.
7. **Citations:** verify every PMID (NCBI / Europe PMC), DOI (Crossref), and regulatory URL before committing it to a seed file. Cite studies inline in Markdown with `[^pmid-12345678]` (or `[^doi-...]` / `[^study-slug]`) so `pnpm content:verify-citations` verifies both directions with zero orphans.
8. **Dates:** use ISO date strings (`"YYYY-MM-DD"`, e.g. `"2026-12-01"`). Quote them in YAML so YAML parsers do not coerce them inconsistently.
9. **Images:** `alt` text is strictly required whenever an image object (`photo`, `coverImage`) is provided. `publicId` is a Cloudinary public ID, or a file inside `project/public/images/` for local dev when Cloudinary env vars are blank.
10. **Markdown custom blocks:**
    - `:::takeaways[Optional title]` ... `:::`
    - `:::callout{type="note" eyebrow="Maths, not prescriptions"}` ... `:::` (use `type="caution"` for safety/warning callouts)
    - `{{calculator peptide="semaglutide" vial="5" water="2" dose="250mcg"}}`
    - First mentions of published peptide names/aliases and glossary terms/aka are auto-linked automatically; do not manually link every repeated occurrence.

---

## Collection schemas and examples

### 1. `peptides` (`content-seed/peptides/<slug>.md`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | string | Yes | Display name (e.g. `"Semaglutide"`) |
| `slug` | slug | Yes | Unique lowercase hyphenated identifier |
| `aliases` | string[] | No (`[]`) | Synonyms, brand names, abbreviations |
| `category` | string | Yes | e.g. `"GLP-1 & metabolic"`, `"Healing & recovery"` |
| `isPeptide` | boolean | No (`true`) | Set `false` for non-peptides like MK-677 and NAD+ |
| `chemicalClass` | string | No | Short chemical description |
| `summary` | string | Yes | 1–2 plain-English sentences for cards and search |
| `metaDescription` | string (≤320) | No | Plain meta description |
| `keyTakeaways` | string[] | No (`[]`) | 3–5 plain-English bullets |
| `mechanism` | string | Yes | Plain-English + technical mechanism |
| `evidenceGrade` | `"A"\|"B"\|"C"\|"D"` | Yes | D6 4-tier evidence grade |
| `evidenceSummary` | string | No | One-sentence explanation of the grade |
| `routes` | string[] (≥1) | Yes | Delivery routes |
| `halfLife` | string | Yes | e.g. `"~7 days"` |
| `storageDry` | string | Yes | Dry/unopened storage guidance |
| `storageMixed` | string | Yes | Mixed/in-use storage guidance |
| `wadaStatus` | string | Yes | e.g. `"Not prohibited (monitored)"`, `"Prohibited (S0)"` |
| `rxRequired` | boolean | No (`false`) | Whether a prescription is required |
| `reconstitutionPreset` | object \| null | No (`null`) | `{ vialMg, waterMl, targetDoseMcg, syringeType: "U-100"\|"U-50"\|"U-30", notes? }` |
| `labelDoses` | array | No (`[]`) | Approved drugs only: `{ indication, dose, schedule, route, citation, sourceUrl? }` |
| `studyDoseRanges` | array | No (`[]`) | Cited study doses: `{ context, doseRange, frequency, route, citation, pmid?, doi? }` |
| `sideEffects` | array | No (`[]`) | `{ name, frequency?, severity?: "common"\|"less-common"\|"serious", notes? }` |
| `contraindications` | string[] | No (`[]`) | Who should not use it |
| `interactions` | array | No (`[]`) | `{ substance, severity: "avoid"\|"caution"\|"monitor", mechanism, citation? }` |
| `legalStatus` | LegalStatus | Yes | `"approved"\|"compoundable"\|"research-only"\|"restricted"` |
| `regulatoryEntry` | slug \| null | No (`null`) | Slug in `regulatory/` |
| `priceRanges` | array | No (`[]`) | `{ channel, lowUsd, highUsd, unit, notes?, sourceLabel?, sourceUrl? }` (no sellers!). A cost page needs `sourceLabel` or `sourceUrl` on every range |
| `priceCheckedDate` | ISO date \| null | Conditional | **Required** whenever `priceRanges` is non-empty |
| `costNotes` | Markdown string | No | Cost explainer copy. `/peptides/{slug}/cost` exists only when this, `priceRanges` and `priceCheckedDate` are all set (see "Stage 12 pages" below) |
| `costMetaDescription` | string (≤320) | No | Meta description for the cost page |
| `halfLifeData` | object \| null | No (`null`) | `{ hours, citation, sourceUrl?, pmid?, doi?, notes? }`. Feeds the half-life tool; no object means the peptide is not offered there |
| `mixedShelfLife` | array | No (`[]`) | `{ condition, days, citation, sourceUrl?, pmid?, doi?, notes? }` per cited storage limit. Feeds the shelf-life tool |
| `perVialNotes` | array | No (`[]`) | One entry per vial size: `{ vialMg, waterMl?, targetDoseMcg?, syringeType?, metaDescription, notes (Markdown), status }`. See "Stage 12 pages" below |
| `legalAccessSummary` | string | No | General legal access info only (no named providers) |
| `goals` | slug[] | No (`[]`) | Slugs in `goals/` |
| `relatedPeptides` | slug[] | No (`[]`) | Slugs in `peptides/` |
| `studies` | slug[] | No (`[]`) | Slugs in `studies/` |
| `faqs` | `{ question, answer }[]` | No (`[]`) | 5–8 FAQs |
| `author` | slug \| null | No (`null`) | Slug in `people/` |
| `reviewer` | slug \| null | No (`null`) | Slug in `people/` (D2: `null` until real reviewer signs off) |
| `lastReviewed` | ISO date \| null | No (`null`) | Date of clinical sign-off |
| `status` | `"draft"\|"published"` | No (`"draft"`) | Public reads serve `"published"` only |
| `popularRank` | positive int \| null | No (`null`) | Optional ordering for Home popular peptides |
| `sample` | boolean | No (`false`) | `true` for replaceable sample fixtures |
| *(Markdown body)* | string | Yes | Mapped to `body` |

**Example (`content-seed/peptides/semaglutide.md`):**

```markdown
---
name: Semaglutide
slug: semaglutide
aliases: ["GLP-1 receptor agonist", "Ozempic", "Wegovy"]
category: GLP-1 & metabolic
isPeptide: true
summary: Prescription GLP-1 receptor agonist with Grade A trial evidence.
mechanism: Mimics native GLP-1 with an albumin-binding fatty-acid tail.
evidenceGrade: A
routes: ["Subcutaneous injection", "Oral tablet"]
halfLife: "~7 days"
storageDry: Refrigerate unopened pens at 2-8 C.
storageMixed: Follow the prescribing leaflet in-use window.
wadaStatus: Not prohibited (monitored)
rxRequired: true
legalStatus: approved
regulatoryEntry: semaglutide
priceRanges:
  - channel: Brand-name list price
    lowUsd: 900
    highUsd: 1400
    unit: per month
priceCheckedDate: "2026-12-01"
goals: ["weight-loss"]
studies: ["step-1-wilding-2021"]
author: null
reviewer: null
lastReviewed: null
status: published
sample: true
---

## How semaglutide works

Body copy here, with `:::takeaways`, `:::callout`, and `{{calculator peptide="semaglutide"}}`.
```

---

### 2. `blends` (`content-seed/blends/<slug>.md`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | string | Yes | Display name (e.g. `"BPC-157 + TB-500"`) |
| `slug` | slug | Yes | Unique slug |
| `summary` | string | Yes | Short description |
| `metaDescription` | string (≤320) | No | Plain meta description |
| `components` | `{ peptide: slug, mg: number }[]` | Yes | 2–4 peptide refs with positive `mg` (4 is the most the blend maths accepts). Every component's peptide must be published or the page returns 404 |
| `commonVialSizes` | string[] | No (`[]`) | e.g. `["5 mg + 5 mg (10 mg total)"]` |
| `combinationEvidence` | string | No | Plain text on what is known about the mix itself. Leave empty when no study tested it: the page then says so |
| `studies` | slug[] | No (`[]`) | Studies of the combination itself (not of its single ingredients). Slugs in `studies/` |
| `faqs` | FaqItem[] | No (`[]`) | |
| `author`, `reviewer` | slug \| null | No (`null`) | |
| `lastReviewed` | ISO date \| null | No (`null`) | |
| `status` | `"draft"\|"published"` | No (`"draft"`) | |
| `sample` | boolean | No (`false`) | |
| *(Markdown body)* | string | Yes | Mapped to `notes` |

**Example (`content-seed/blends/bpc-157-tb-500.md`):**

```markdown
---
name: BPC-157 + TB-500
slug: bpc-157-tb-500
summary: Two-peptide research blend combining BPC-157 and TB-500 in a single vial.
components:
  - peptide: bpc-157
    mg: 5
  - peptide: tb-500
    mg: 5
commonVialSizes:
  - "5 mg + 5 mg (10 mg total)"
author: null
reviewer: null
lastReviewed: null
status: draft
sample: true
---

## Blend concentration notes

Explain how adding diluent affects both peptides in the same vial.
```

---

### 2b. Stage 12 pages: cost explainers, per-vial pages, tool data

These pages have no files of their own. They are fields on the peptide (and blend) files above, and each page exists only when its data is complete.

| Page | Where the content lives | Appears when |
| --- | --- | --- |
| `/peptides/{slug}/cost` | `costNotes`, `costMetaDescription`, `priceRanges`, `priceCheckedDate` on the peptide | peptide published **and** `costNotes` non-empty **and** at least one price range **and** a checked date |
| `/tools/reconstitution-calculator/{slug}-{mg}` | one `perVialNotes` entry (decimal sizes use a hyphen: 2.5 mg is `…-2-5`) | peptide published **and** entry `status: published` **and** `notes` has at least 200 words |
| `/peptides/blends/{slug}` | `blends/<slug>.md` | blend published and every component peptide published |
| `/tools/half-life-calculator` | `halfLifeData` on each peptide | a peptide appears in the tool only if it has `halfLifeData` |
| `/tools/shelf-life-calculator` | `mixedShelfLife` on each peptide | a peptide appears in the tool only if it has at least one entry |
| `/tools/reconstitution-chart` | none (pure maths) | always |

Rules the seed loader and `pnpm content:check` enforce on **published** peptides:

- **Cost page:** `costNotes` starts at `##` (no `#` heading), `costMetaDescription` is set, every price range has `sourceLabel` or `sourceUrl` (a public, non-seller source; a `sourceUrl` must be on an allowed domain, which now includes `medicaid.gov` and `cms.gov` for price data), and the checked date is set. A missing link is only a warning. Prices older than the admin age limit warn. Show prices as ranges, never an offer. No sellers, clinics or pharmacies.
- **Per-vial entry (status `published`):** `notes` at least 200 words of text specific to that vial size, no `#` heading, `metaDescription` set (≤320 characters). `vialMg` must be unique within the peptide, and two peptides cannot produce the same page slug. An entry with status `draft` or fewer than 200 words publishes nothing and is not an error.
- **`waterMl`, `targetDoseMcg`, `syringeType`** on a per-vial entry fill in the calculator; otherwise the page uses the peptide's `reconstitutionPreset`, then 2 mL, 250 mcg and U-100.
- **`halfLifeData` and `mixedShelfLife`** need a `citation` and, where one exists, a `sourceUrl` or PMID or DOI. Add a figure only when a label or study states it. Check it against the source first.
- **Blend `combinationEvidence` and `studies`:** leave both empty if nothing tested the combination. The page then states that no study was found, so confirm that is true before publishing a blend.
- Per-vial notes and cost notes support the same Markdown as other bodies. Use plain links to allowed domains for sources; the inline `[^pmid-…]` footnote syntax is only checked in file bodies.

---

### 3. `goals` (`content-seed/goals/<slug>.md`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | string | Yes | e.g. `"Weight loss"` |
| `slug` | slug | Yes | Unique slug |
| `intro` | string | Yes | Short hub intro |
| `metaDescription` | string (≤320) | No | |
| `peptides` | slug[] | No (`[]`) | Ordered list (public reads enforce approved medicines first) |
| `relatedGoals` | slug[] | No (`[]`) | Slugs in `goals/` |
| `faqs` | FaqItem[] | No (`[]`) | |
| `displayOrder` | integer ≥ 0 | No (`0`) | Sort position on `/categories` and Home |
| `author`, `reviewer` | slug \| null | No (`null`) | |
| `lastReviewed` | ISO date \| null | No (`null`) | |
| `status` | `"draft"\|"published"` | No (`"draft"`) | |
| `sample` | boolean | No (`false`) | |
| *(Markdown body)* | string | Yes | Mapped to `body` |

**Example (`content-seed/goals/weight-loss.md`):**

```markdown
---
name: Weight loss
slug: weight-loss
intro: Evidence-first guide to peptides studied for weight management.
peptides: ["semaglutide"]
displayOrder: 1
author: null
reviewer: null
lastReviewed: null
status: published
sample: true
---

## What the evidence supports

Editorial analysis here.
```

---

### 4. `comparisons` (`content-seed/comparisons/<slug>.md`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | Yes | e.g. `"Semaglutide vs Tirzepatide"` |
| `slug` | slug | Yes | Must include `-vs-` (`{a}-vs-{b}`) |
| `metaDescription` | string (≤320) | No | |
| `peptideA` | slug | Yes | First peptide slug |
| `peptideB` | slug | Yes | Second peptide slug (must differ from `peptideA`) |
| `verdictSummary` | string | Yes | Direct answer in the first two sentences |
| `relatedComparisons` | slug[] | No (`[]`) | Slugs in `comparisons/` |
| `faqs` | FaqItem[] | No (`[]`) | |
| `author`, `reviewer` | slug \| null | No (`null`) | |
| `lastReviewed` | ISO date \| null | No (`null`) | |
| `status` | `"draft"\|"published"` | No (`"draft"`) | Keep `"draft"` if body is under 600 words |
| `sample` | boolean | No (`false`) | |
| *(Markdown body)* | string | Yes | Mapped to `body` (≥ 600 words required before publish) |

**Example (`content-seed/comparisons/semaglutide-vs-tirzepatide.md`):**

```markdown
---
title: Semaglutide vs Tirzepatide
slug: semaglutide-vs-tirzepatide
peptideA: semaglutide
peptideB: tirzepatide
verdictSummary: Both are approved once-weekly prescription medicines; semaglutide targets GLP-1 alone while tirzepatide activates both GIP and GLP-1 receptors.
author: null
reviewer: null
lastReviewed: null
status: draft
sample: true
---

## How they differ

Write at least 600 words of original analysis before publishing.
```

---

### 5. `studies` (`content-seed/studies/<slug>.json`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | Yes | Exact published title verified via PubMed / Crossref |
| `slug` | slug | Yes | Unique slug (e.g. `step-1-wilding-2021`) |
| `shortName` | string | No | Short table label (e.g. `"STEP 1 (Wilding et al.)"`) |
| `authors` | string | No | Citation author list |
| `journal` | string | No | Journal name |
| `year` | integer (1900–2100) | Yes | Publication year |
| `type` | `"RCT"\|"Observational"\|"Animal"\|"In vitro"` | Yes | Study design |
| `sampleSize` | string | Yes | e.g. `"1,961"` or `"36 rats"` |
| `finding` | string | Yes | Specific measured outcome |
| `pmid` | digits string \| null | No (`null`) | Unique where present |
| `doi` | `10.<prefix>/<suffix>` \| null | No (`null`) | Unique where present |
| `url` | http(s) URL | No | Optional primary source link |
| `peptides` | slug[] | No (`[]`) | Slugs in `peptides/` |
| `sample` | boolean | No (`false`) | |

**Example (`content-seed/studies/step-1-wilding-2021.json`):**

```json
{
  "title": "Once-Weekly Semaglutide in Adults with Overweight or Obesity",
  "slug": "step-1-wilding-2021",
  "shortName": "STEP 1 (Wilding et al.)",
  "authors": "Wilding JPH, Batterham RL, Calanna S, et al.",
  "journal": "N Engl J Med",
  "year": 2021,
  "type": "RCT",
  "sampleSize": "1,961",
  "finding": "Once-weekly semaglutide 2.4 mg produced -14.9% mean body-weight change at 68 weeks versus -2.4% with placebo.",
  "pmid": "33567185",
  "doi": "10.1056/NEJMoa2032183",
  "peptides": ["semaglutide"],
  "sample": true
}
```

---

### 6. `regulatoryEntries` (`content-seed/regulatory/<slug>.json`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `peptide` | slug | Yes | Unique 1:1 link to a slug in `peptides/` |
| `slug` | slug | Yes | Unique slug (match the peptide's slug) |
| `legalStatus` | LegalStatus | Yes | `"approved"\|"compoundable"\|"research-only"\|"restricted"` |
| `fdaStatus` | string | Yes | Primary regulatory status detail |
| `approvedBrands` | string[] | No (`[]`) | Approved brand names |
| `compounding503A` | string | Yes | 503A status detail |
| `compounding503B` | string | Yes | 503B status detail |
| `compoundingSummary` | string | Yes | Neutral Western-reader summary for the tracker table |
| `rxRequired` | boolean | Yes | Prescription requirement |
| `wadaStatus` | string | Yes | WADA prohibited list status |
| `countryNotes` | `{ region, note, sourceUrl? }[]` | No (`[]`) | Stored in data model; not shown as region toggles in UI |
| `sourceUrl` | http(s) URL | Yes | Verified primary regulator URL |
| `sourceTitle` | string | No | Title of the cited regulatory source |
| `checkedDate` | ISO date | Yes | Date the source was verified |
| `changeLog` | `{ date, field, from, to, sourceUrl, summary? }[]` | No (`[]`) | Chronological status change log |
| `status` | `"draft"\|"published"` | No (`"draft"`) | |
| `sample` | boolean | No (`false`) | |

**Example (`content-seed/regulatory/semaglutide.json`):**

```json
{
  "peptide": "semaglutide",
  "slug": "semaglutide",
  "legalStatus": "approved",
  "fdaStatus": "Approved prescription medicine (NDA 209637 / NDA 215256).",
  "approvedBrands": ["Ozempic", "Wegovy", "Rybelsus"],
  "compounding503A": "Limited to narrow patient-specific statutory exceptions.",
  "compounding503B": "Not permitted outside declared shortage periods.",
  "compoundingSummary": "Limited to specific statutory exceptions",
  "rxRequired": true,
  "wadaStatus": "Not prohibited (monitored)",
  "countryNotes": [],
  "sourceUrl": "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=209637",
  "checkedDate": "2026-12-01",
  "changeLog": [
    {
      "date": "2026-12-01",
      "field": "checkedDate",
      "from": "Unverified",
      "to": "Verified approved prescription status",
      "sourceUrl": "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=215256"
    }
  ],
  "status": "published",
  "sample": true
}
```

---

### 7. `people` (`content-seed/people/<slug>.json`)

> **D2 rule:** Never invent a person. Only create a `people/*.json` record for a real author or contracted, credentialed medical reviewer.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | string | Yes | Real person's full name |
| `slug` | slug | Yes | Unique slug |
| `role` | `"author"\|"reviewer"\|"both"` | Yes | |
| `credentials` | string | Conditional | Required for published reviewers (e.g. `"PharmD"`, `"MD"`) |
| `jobTitle` | string | No | |
| `licenceNumber` | string | No | Professional licence number |
| `licenceLookupUrl` | http(s) URL | No | Public licence verification link |
| `bio` | string | Yes | Short factual bio |
| `photo` | `{ publicId, alt, width?, height? } \| null` | No (`null`) | `alt` required whenever `photo` is present |
| `conflicts` | string | No (`"None declared."`) | Conflict-of-interest disclosure |
| `status` | `"draft"\|"published"` | No (`"draft"`) | |
| `sample` | boolean | No (`false`) | |

**Example (illustrative template — add only for real people):**

```json
{
  "name": "Real Clinician Name",
  "slug": "real-clinician-name",
  "role": "reviewer",
  "credentials": "PharmD",
  "jobTitle": "Clinical Pharmacist",
  "licenceNumber": "RPH-123456",
  "licenceLookupUrl": "https://example.gov/licence-lookup",
  "bio": "Factual biography covering clinical training and practice.",
  "photo": {
    "publicId": "reviewers/real-clinician-name",
    "alt": "Portrait of Real Clinician Name, PharmD",
    "width": 400,
    "height": 400
  },
  "conflicts": "None declared.",
  "status": "draft",
  "sample": false
}
```

---

### 8. `glossaryTerms` (`content-seed/glossary/<slug>.md`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `term` | string | Yes | Canonical term |
| `slug` | slug | Yes | Unique slug |
| `aka` | string[] | No (`[]`) | Synonyms also picked up by auto-linking and search |
| `definition` | string | Yes | Concise one-sentence definition |
| `metaDescription` | string (≤320) | No | |
| `workedExample` | string | No | Optional concise numeric example |
| `related` | slug[] | No (`[]`) | Slugs in `glossary/` |
| `faqs` | FaqItem[] | No (`[]`) | |
| `author`, `reviewer` | slug \| null | No (`null`) | |
| `lastReviewed` | ISO date \| null | No (`null`) | |
| `status` | `"draft"\|"published"` | No (`"draft"`) | |
| `sample` | boolean | No (`false`) | |
| *(Markdown body)* | string | Yes | Mapped to `body` |

**Example (`content-seed/glossary/reconstitution.md`):**

```markdown
---
term: Reconstitution
slug: reconstitution
aka: ["reconstituting"]
definition: Dissolving a freeze-dried peptide powder in a measured volume of diluent to reach a known concentration.
related: []
author: null
reviewer: null
lastReviewed: null
status: published
sample: true
---

## Concentration arithmetic

Expanded explanation here.
```

---

### 9. `posts` (`content-seed/posts/<slug>.md`)

Guides (`type: "guide"`) and news (`type: "news"`) share one collection.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | Yes | Headline |
| `slug` | slug | Yes | Unique slug |
| `type` | `"guide"\|"news"` | Yes | Determines `/guides/{slug}` vs `/news/{slug}` |
| `dek` | string | Yes | One-sentence standfirst / dek |
| `metaDescription` | string (≤320) | No | |
| `keyTakeaways` | string[] | No (`[]`) | |
| `coverImage` | ImageAsset \| null | No (`null`) | `alt` required when set |
| `publishedAt` | ISO date \| null | No (`null`) | Publication date |
| `relatedPeptides` | slug[] | No (`[]`) | Slugs in `peptides/` |
| `relatedPosts` | slug[] | No (`[]`) | Slugs in `posts/` |
| `studies` | slug[] | No (`[]`) | Slugs in `studies/` |
| `faqs` | FaqItem[] | No (`[]`) | |
| `author`, `reviewer` | slug \| null | No (`null`) | |
| `lastReviewed` | ISO date \| null | No (`null`) | |
| `status` | `"draft"\|"published"` | No (`"draft"`) | |
| `sample` | boolean | No (`false`) | |
| *(Markdown body)* | string | Yes | Mapped to `body` |

**Example (`content-seed/posts/how-to-reconstitute-peptides.md`):**

```markdown
---
title: How peptide reconstitution maths works
slug: how-to-reconstitute-peptides
type: guide
dek: Step-by-step walkthrough of concentration arithmetic for dry vials.
publishedAt: "2026-12-01"
relatedPeptides: ["semaglutide"]
author: null
reviewer: null
lastReviewed: null
status: published
sample: true
---

## The two-formula method

Body content here.
```

---

### 9b. `pages` (`content-seed/pages/<slug>.md`)

Editorial copy for trust, legal, and utility pages (`/about`, `/methodology`, `/editorial-policy`, `/medical-disclaimer`, `/privacy`, `/terms`, `/faq`), editable via `/admin/pages`.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | Yes | Page H1 |
| `slug` | slug | Yes | Route slug (e.g. `about`, `methodology`, `privacy`) |
| `eyebrow` | string (≤80) | No | Mono eyebrow label |
| `subtitle` | string | Yes | Lead paragraph below H1 |
| `metaDescription` | string (≤320) | No | Plain meta description |
| `category` | `"trust"\|"legal"\|"utility"` | No (`"trust"`) | Page grouping in admin |
| `faqs` | FaqItem[] | No (`[]`) | Structured FAQ entries (used on `/faq`) |
| `legalReviewStatus` | string \| null | No (`null`) | Internal flag (e.g. `"Draft pending legal review"`); never rendered on public pages |
| `status` | `"draft"\|"published"` | No (`"published"`) | |
| `sample` | boolean | No (`false`) | |
| *(Markdown body)* | string | Yes | Mapped to `body` |

---

### 10. `corrections` (`content-seed/corrections/<slug>.json`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `slug` | slug | Yes | Unique slug (e.g. `2026-12-01-semaglutide-storage`) |
| `page` | internal path | Yes | Must start with `/` (e.g. `"/peptides/semaglutide"`) |
| `pageTitle` | string | No | Human-readable page title |
| `date` | ISO date | Yes | Date fixed |
| `summary` | string | Yes | Plain description of what changed |
| `status` | `"draft"\|"published"` | No (`"published"`) | |
| `sample` | boolean | No (`false`) | |

**Example:**

```json
{
  "slug": "2026-12-01-semaglutide-storage-note",
  "page": "/peptides/semaglutide",
  "pageTitle": "Semaglutide",
  "date": "2026-12-01",
  "summary": "Clarified unopened refrigeration temperature range to match prescribing label.",
  "status": "published",
  "sample": true
}
```

---

### 11. `redirects` (`content-seed/redirects/<name>.json`)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `from` | internal path | Yes | Unique normalized path starting with `/` |
| `to` | internal path | Yes | Target path starting with `/` (must differ from `from`) |
| `code` | `301\|302\|307\|308` | No (`301`) | HTTP redirect status |
| `note` | string (≤300) | No | Why the redirect exists |
| `sample` | boolean | No (`false`) | |

**Example (`content-seed/redirects/old-semaglutide.json`):**

```json
{
  "from": "/old-semaglutide",
  "to": "/peptides/semaglutide",
  "code": 301,
  "note": "Legacy URL redirect.",
  "sample": true
}
```

---

### 12–14. Operational collections (runtime only — schema summary)

- **`messages`** (`lib/schemas/operations.ts` → `messageSchema`): `{ kind: "contact" | "error-report", name?, email, pageUrl?, subject?, body (10–5000 chars), status: "new" | "read" | "resolved", ipHash? }`. Auto-deleted after 180 days via TTL index on `createdAt`.
- **`subscribers`** (`subscriberSchema`): `{ email (unique), status: "pending" | "confirmed" | "unsubscribed", confirmToken: string | null, unsubscribeToken: string, sourcePage?, confirmedAt: Date | null, unsubscribedAt: Date | null }`.
- **`admins`** (`adminSchema`): `{ email (unique), passwordHash (argon2), totpSecret, lastLoginAt: Date | null }`. Created via `pnpm create-admin`.
- **`rateLimits`** (`rateLimitSchema`): `{ key (unique), count, expiresAt }` with a TTL index (`expireAfterSeconds: 0`) on `expiresAt`.

---

## Running the seed and content-check scripts

```powershell
# From project/
pnpm content:check   # runs seed --dry-run, content:verify-citations, and content:check-copy
pnpm seed --dry-run  # validates schemas and cross-collection slugs without touching MongoDB
pnpm seed
```

`pnpm seed` is idempotent: running it twice in a row updates existing slugs in place without duplicating records, syncs all MongoDB indexes, creates or verifies the local Atlas Search indexes (when running against `mongodb-atlas-local`), and updates the Fuse.js fallback index.
