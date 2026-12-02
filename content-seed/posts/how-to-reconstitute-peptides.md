---
title: How peptide reconstitution maths works
slug: how-to-reconstitute-peptides
type: guide
dek: A clear, step-by-step walkthrough of concentration arithmetic — converting vial milligrams, diluent millilitres, and syringe units without guesswork.
metaDescription: Learn how peptide reconstitution concentration maths works with worked U-100 syringe examples and error-prevention checks.
keyTakeaways:
  - Total milligrams in the vial never change when you add more diluent; only the concentration per millilitre changes.
  - Convert milligrams to micrograms first (1 mg = 1,000 mcg) to prevent common ten-fold arithmetic errors.
  - Double-check syringe scale (U-100, U-50, or U-30) and avoid drawings below 2 units where visual accuracy drops.
coverImage:
  publicId: reconstitution-steps.svg
  alt: Three-step concentration calculation diagram showing a 5 mg dry vial combined with 2.0 mL water yielding 2.5 mg/mL or 25 mcg per U-100 unit.
  width: 720
  height: 220
  caption: Worked arithmetic example for a 5 mg vial mixed with 2.0 mL diluent.
author: null
reviewer: null
lastReviewed: null
publishedAt: "2026-12-01"
relatedPeptides:
  - semaglutide
relatedPosts: []
studies: []
faqs:
  - question: What is the difference between mg and mcg?
    answer: One milligram (mg) equals 1,000 micrograms (mcg). Mixing up the two units causes a 1,000-fold calculation error, so converting every number to micrograms before dividing is the safest habit.
  - question: Why do approved GLP-1 pens skip reconstitution?
    answer: Commercial medicines like semaglutide are manufactured and filled at fixed concentrations in calibrated pens so users dial a labelled milligram dose directly.
status: published
sample: true
---

:::takeaways[Before you calculate]
- Write down all three inputs before touching a calculator: vial strength in mg, diluent volume in mL, and target measure in mcg or mg.
- On a standard U-100 syringe, 100 units equal 1.0 mL (10 units = 0.1 mL).
- This guide explains unit maths only; it is not medical advice or a dosing recommendation.
:::

## The two-formula method

Every reconstitution calculation reduces to two divisions. First, find concentration:

`Concentration (mcg/mL) = (Vial mg × 1,000) ÷ Diluent mL`

Second, find syringe units on a U-100 scale (where 1 mL = 100 units):

`Units = (Target dose in mcg ÷ Concentration in mcg/mL) × 100`

Take a 5 mg vial dissolved in 2.0 mL of water. That gives 5,000 mcg ÷ 2.0 mL = 2,500 mcg/mL. Divide by 100 units per mL and each single unit holds 25 mcg. A 250 mcg measure therefore corresponds to 10 units (0.10 mL).

## Common mistakes to catch early

| Mistake | Why it happens | How to catch it |
| --- | --- | --- |
| Treating mg as mcg | Dropping the × 1,000 conversion | Check whether your result looks 10× or 1,000× off |
| Drawing under 2 units | Too little diluent for a small measure | Re-check concentration; tiny draws amplify reading error |
| Exceeding barrel capacity | More units than the syringe holds | Verify U-30 (30u), U-50 (50u), or U-100 (100u) markings |

Commercial prescription medicines such as semaglutide avoid manual dilution altogether by shipping in pre-filled, fixed-concentration pens.

:::callout{type="caution" eyebrow="Spotting unsafe products"}
Arithmetic accuracy does not make an unverified vial safe. Research-labelled vials are not audited for sterility, fill weight, or purity, so the real amount inside the glass may not match the printed milligram label.
:::

{{calculator peptide="semaglutide" vial="5" water="2" dose="250mcg"}}
