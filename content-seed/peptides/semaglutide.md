---
name: Semaglutide
slug: semaglutide
aliases:
  - GLP-1 receptor agonist
  - Ozempic
  - Wegovy
  - Rybelsus
category: GLP-1 & metabolic
isPeptide: true
chemicalClass: 31-amino-acid GLP-1 receptor agonist
summary: Prescription GLP-1 receptor agonist with Grade A human trial evidence for type 2 diabetes, chronic weight management, and cardiovascular risk reduction.
metaDescription: Semaglutide overview covering mechanism, Grade A clinical trials (STEP 1 and SELECT), label doses, side effects, legal status, and dosing maths.
keyTakeaways:
  - Semaglutide is an approved prescription peptide backed by large human randomised controlled trials, including STEP 1 (n = 1,961) and SELECT (n = 17,604).
  - Commercial injections come in pre-filled pens rather than dry vials; any dry-vial reconstitution maths shown here is for arithmetic clarity only, not a personal dosing plan.
  - Gastrointestinal symptoms such as nausea and diarrhoea are the most common side effects, especially during dose escalation.
  - Products labelled for research use only are not reviewed for purity, sterility, or accurate fill weight.
mechanism: Semaglutide mimics native glucagon-like peptide-1 (GLP-1) with a fatty-acid side chain that binds albumin, slowing breakdown and extending its half-life to roughly 7 days. It activates GLP-1 receptors in the pancreas and brain, raising glucose-dependent insulin release, slowing gastric emptying, and dampening appetite signals.
evidenceGrade: A
evidenceSummary: Approved for defined medical indications and backed by multiple large phase 3 randomised controlled trials measuring weight change and cardiovascular outcomes.
routes:
  - Subcutaneous injection
  - Oral tablet
halfLife: ~7 days (approx. 1 week)
storageDry: Commercial pens are supplied pre-mixed; store unopened pens refrigerated at 2-8 C and protect from freezing.
storageMixed: Follow the prescribing leaflet for each product; once in use, check the manufacturer's room-temperature window and discard on schedule.
wadaStatus: Not prohibited (monitored)
rxRequired: true
reconstitutionPreset:
  vialMg: 5
  waterMl: 2
  targetDoseMcg: 250
  syringeType: U-100
  notes: Arithmetic example only. Approved semaglutide products are dispensed as pre-filled pens or tablets, not lyophilized vials.
labelDoses:
  - indication: Chronic weight management (injectable prescribing label)
    dose: 0.25 mg starting, escalating over 16 weeks to 2.4 mg maintenance
    schedule: Once weekly
    route: Subcutaneous injection
    citation: Wegovy prescribing record (NDA 215256)
    sourceUrl: https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=215256
  - indication: Type 2 diabetes (injectable prescribing label)
    dose: 0.25 mg starting for 4 weeks, then 0.5 mg, up to 1 mg or 2 mg
    schedule: Once weekly
    route: Subcutaneous injection
    citation: Ozempic prescribing record (NDA 209637)
    sourceUrl: https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=209637
studyDoseRanges:
  - context: STEP 1 weight-management trial (68 weeks, adults without diabetes)
    doseRange: 2.4 mg maintenance after 16-week titration
    frequency: Once weekly
    route: Subcutaneous injection
    citation: Wilding et al., N Engl J Med 2021
    pmid: "33567185"
    doi: 10.1056/NEJMoa2032183
  - context: SELECT cardiovascular outcomes trial (mean 39.8 months follow-up)
    doseRange: 2.4 mg maintenance
    frequency: Once weekly
    route: Subcutaneous injection
    citation: Lincoff et al., N Engl J Med 2023
    pmid: "37952131"
    doi: 10.1056/NEJMoa2307563
sideEffects:
  - name: Nausea
    frequency: Very common (often highest after dose increases)
    severity: common
    notes: Typically mild to moderate and tends to settle after the escalation phase.
  - name: Diarrhoea or constipation
    frequency: Common
    severity: common
  - name: Discontinuation due to gastrointestinal symptoms
    frequency: 4.5% vs 0.8% placebo in STEP 1
    severity: less-common
  - name: Pancreatitis or gallbladder disease
    frequency: Uncommon
    severity: serious
    notes: Severe persistent abdominal pain needs prompt medical evaluation.
contraindications:
  - Personal or family history of medullary thyroid carcinoma
  - Multiple Endocrine Neoplasia syndrome type 2 (MEN 2)
  - Known serious hypersensitivity to semaglutide or product excipients
  - Pregnancy
interactions:
  - substance: Insulin or sulfonylureas
    severity: caution
    mechanism: Additive glucose lowering raises the risk of hypoglycaemia; prescribers often adjust background doses.
  - substance: Narrow-therapeutic-index oral medicines
    severity: monitor
    mechanism: Delayed gastric emptying can shift the absorption timing of swallowed tablets.
legalStatus: approved
regulatoryEntry: semaglutide
priceRanges:
  - channel: Brand-name list price (uninsured)
    lowUsd: 900
    highUsd: 1400
    unit: per month
    notes: Retail list ranges vary by dose strength and insurance coverage.
  - channel: Insured prescription co-pay
    lowUsd: 25
    highUsd: 150
    unit: per month
    notes: Depends on plan formulary and indication criteria.
priceCheckedDate: "2026-12-01"
legalAccessSummary: Available by prescription from a licensed clinician as approved pre-filled pens or oral tablets.
goals:
  - weight-loss
relatedPeptides: []
studies:
  - step-1-wilding-2021
  - select-lincoff-2023
faqs:
  - question: Is semaglutide a true peptide?
    answer: Yes. Semaglutide is a 31-amino-acid peptide engineered to mimic human GLP-1 while resisting rapid enzymatic breakdown, giving it a roughly 7-day half-life.
  - question: Does approved semaglutide need reconstitution?
    answer: No. Approved injectable semaglutide products are supplied as ready-to-use pens, and oral semaglutide comes as tablets. Reconstitution maths only applies when working out concentrations for dry-powder vials.
  - question: What did the SELECT trial measure?
    answer: SELECT followed 17,604 adults with cardiovascular disease and BMI of 27 or higher without diabetes for a mean of 39.8 months. Major cardiovascular events occurred in 6.5% on semaglutide 2.4 mg versus 8.0% on placebo (HR 0.80).
author: null
reviewer: null
lastReviewed: null
status: published
popularRank: 1
sample: true
---

:::takeaways[What the clinical data shows]
- Large randomised trials establish semaglutide as a Grade A medicine for glycaemic control, chronic weight management, and cardiovascular risk reduction.
- Dose titration on the prescribing label steps up slowly over 16 weeks to keep nausea and other stomach side effects manageable.
- Commercial products are dispensed ready-to-use; dry vials sold outside regulated supply chains carry purity and fill-weight risks.
:::

## How semaglutide works

Native GLP-1 breaks down in your bloodstream within a couple of minutes. Semaglutide swaps two amino acids and attaches a fatty-acid tail so the peptide rides along on blood albumin, stretching its half-life to about one week.

Once bound to GLP-1 receptors, it does three practical things. It prompts the pancreas to release insulin when blood glucose rises, slows how fast food leaves the stomach, and signals fullness centres in the brain.

## Evidence and trial outcomes

In the 68-week STEP 1 trial (1,961 adults without diabetes), participants given once-weekly semaglutide 2.4 mg alongside lifestyle coaching lost an average of 14.9% of baseline body weight, compared with 2.4% on placebo; half of the semaglutide group (50.5%) lost at least 15% of starting weight[^pmid-33567185].

Two years later, the SELECT trial tracked 17,604 adults with existing heart disease and overweight or obesity without diabetes for a mean of 39.8 months. A composite of cardiovascular death, nonfatal heart attack, or nonfatal stroke happened in 6.5% of the semaglutide group versus 8.0% on placebo (hazard ratio 0.80)[^pmid-37952131].

## Dosing maths and reconstitution context

Approved semaglutide pens deliver fixed milligram increments without any mixing. Where readers encounter dry-vial labels, understanding concentration arithmetic during reconstitution helps prevent ten-fold dosing errors. Second mentions of reconstitution stay plain text so the page stays easy to scan.

:::callout{type="note" eyebrow="Maths, not prescriptions"}
Prescribing labels define how a medicine is titrated under medical supervision. Calculators on this site convert vial strength, diluent volume, and target dose into syringe units; they never recommend a dose or schedule.
:::

{{calculator peptide="semaglutide" vial="5" water="2" dose="250mcg"}}

## Spotting unsafe products

Unregulated vials labelled for research use or sold without a prescription have not passed batch testing for sterility, endotoxin levels, or accurate peptide content. Independent laboratory checks have found mislabelled salt forms and wide potency swings in unregulated vials.

| Check | Approved medicine | Unregulated research vial |
| --- | --- | --- |
| Sterility and fill verification | Tested per manufacturing lot | Not verified for human use |
| Delivery format | Pre-filled pen or tablet | Dry powder requiring mixing |
| Clinical oversight | Prescribed and monitored | None |
