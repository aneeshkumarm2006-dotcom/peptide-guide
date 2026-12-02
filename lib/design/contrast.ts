export interface ColorPair {
  name: string;
  foreground: string;
  background: string;
  /** WCAG AA threshold: 4.5 for normal text, 3.0 for large text / UI components. */
  minRatio: number;
}

export const V3_TOKENS = {
  paper: "#F3F7F8",
  paper2: "#F9FBFC",
  card: "#FFFFFF",
  mutedSurface: "#EAF1F3",
  secondarySurface: "#E8F3F9",
  tealTint: "#E6F6F4",
  skyTint: "#E2F0F8",

  ink: "#0C1A24",
  ink2: "#1E2E39",
  body: "#384853",
  eyebrow: "#52626E",
  mutedV3: "#5E6D78",

  primary: "#0E5A7A",
  primaryHover: "#0A4361",
  accent: "#1FA59C",
  tealText: "#0D6B64",
  accent2: "#A9D0E8",
  destructive: "#A12727",

  statusApprovedBg: "#E6F6EF",
  statusApprovedFg: "#1E6F52",
  statusCompoundableBg: "#E8F3F9",
  statusCompoundableFg: "#0E5A7A",
  statusResearchBg: "#FFF6DC",
  statusResearchFg: "#7C5A06",
  statusRestrictedBg: "#FDEAEA",
  statusRestrictedFg: "#A12727",

  gradeABg: "#E6F6EF",
  gradeAFg: "#1E6F52",
  gradeBBg: "#E8F3F9",
  gradeBFg: "#0E5A7A",
  gradeCBg: "#FFF6DC",
  gradeCFg: "#7C5A06",
  gradeDBg: "#EDF2F5",
  gradeDFg: "#384853",
} as const;

export function parseHexColor(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, "");
  const normalized =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : cleaned;

  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error(`Invalid hex color: "${hex}"`);
  }

  return [
    parseInt(normalized.slice(0, 2), 16),
    parseInt(normalized.slice(2, 4), 16),
    parseInt(normalized.slice(4, 6), 16),
  ];
}

function srgbChannelToLinear(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexColor(hex);
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export const DESIGN_SYSTEM_COLOR_PAIRS: readonly ColorPair[] = [
  // Primary page & card text pairs
  { name: "Ink on paper background", foreground: V3_TOKENS.ink, background: V3_TOKENS.paper, minRatio: 4.5 },
  { name: "Ink on paper-2 surface", foreground: V3_TOKENS.ink, background: V3_TOKENS.paper2, minRatio: 4.5 },
  { name: "Ink on card surface", foreground: V3_TOKENS.ink, background: V3_TOKENS.card, minRatio: 4.5 },
  { name: "Ink-2 on paper background", foreground: V3_TOKENS.ink2, background: V3_TOKENS.paper, minRatio: 4.5 },
  { name: "Body text on paper background", foreground: V3_TOKENS.body, background: V3_TOKENS.paper, minRatio: 4.5 },
  { name: "Body text on card surface", foreground: V3_TOKENS.body, background: V3_TOKENS.card, minRatio: 4.5 },
  { name: "Body text on paper-2 surface", foreground: V3_TOKENS.body, background: V3_TOKENS.paper2, minRatio: 4.5 },
  { name: "Eyebrow / muted-foreground on paper", foreground: V3_TOKENS.eyebrow, background: V3_TOKENS.paper, minRatio: 4.5 },
  { name: "Eyebrow / muted-foreground on card", foreground: V3_TOKENS.eyebrow, background: V3_TOKENS.card, minRatio: 4.5 },
  { name: "Eyebrow / muted-foreground on paper-2", foreground: V3_TOKENS.eyebrow, background: V3_TOKENS.paper2, minRatio: 4.5 },
  { name: "Eyebrow / muted-foreground on muted surface", foreground: V3_TOKENS.eyebrow, background: V3_TOKENS.mutedSurface, minRatio: 4.5 },
  { name: "V3 muted text on paper background", foreground: V3_TOKENS.mutedV3, background: V3_TOKENS.paper, minRatio: 4.5 },
  { name: "V3 muted text on card surface", foreground: V3_TOKENS.mutedV3, background: V3_TOKENS.card, minRatio: 4.5 },

  // Brand links, buttons & highlights
  { name: "Primary petrol link on paper", foreground: V3_TOKENS.primary, background: V3_TOKENS.paper, minRatio: 4.5 },
  { name: "Primary petrol link on card", foreground: V3_TOKENS.primary, background: V3_TOKENS.card, minRatio: 4.5 },
  { name: "Primary hover link on paper", foreground: V3_TOKENS.primaryHover, background: V3_TOKENS.paper, minRatio: 4.5 },
  { name: "Primary hover link on card", foreground: V3_TOKENS.primaryHover, background: V3_TOKENS.card, minRatio: 4.5 },
  { name: "White text on primary button", foreground: V3_TOKENS.card, background: V3_TOKENS.primary, minRatio: 4.5 },
  { name: "White text on primary-hover button", foreground: V3_TOKENS.card, background: V3_TOKENS.primaryHover, minRatio: 4.5 },
  { name: "White text on dark button (ink-2)", foreground: V3_TOKENS.card, background: V3_TOKENS.ink2, minRatio: 4.5 },
  { name: "White text on dark button hover (ink)", foreground: V3_TOKENS.card, background: V3_TOKENS.ink, minRatio: 4.5 },
  { name: "Ink text on light button hover", foreground: V3_TOKENS.ink, background: V3_TOKENS.mutedSurface, minRatio: 4.5 },
  { name: "Ink text on secondary surface", foreground: V3_TOKENS.ink, background: V3_TOKENS.secondarySurface, minRatio: 4.5 },
  { name: "Ink text on teal accent surface", foreground: V3_TOKENS.ink, background: V3_TOKENS.accent, minRatio: 4.5 },
  { name: "Ink text on sky accent-2 chip", foreground: V3_TOKENS.ink, background: V3_TOKENS.accent2, minRatio: 4.5 },
  { name: "Teal text on teal tint", foreground: V3_TOKENS.tealText, background: V3_TOKENS.tealTint, minRatio: 4.5 },
  { name: "Teal text on card surface", foreground: V3_TOKENS.tealText, background: V3_TOKENS.card, minRatio: 4.5 },
  { name: "White text on destructive button", foreground: V3_TOKENS.card, background: V3_TOKENS.destructive, minRatio: 4.5 },

  // D7 Legal status badges
  { name: "Status badge: Approved", foreground: V3_TOKENS.statusApprovedFg, background: V3_TOKENS.statusApprovedBg, minRatio: 4.5 },
  { name: "Status badge: Compoundable", foreground: V3_TOKENS.statusCompoundableFg, background: V3_TOKENS.statusCompoundableBg, minRatio: 4.5 },
  { name: "Status badge: Research only", foreground: V3_TOKENS.statusResearchFg, background: V3_TOKENS.statusResearchBg, minRatio: 4.5 },
  { name: "Status badge: Restricted", foreground: V3_TOKENS.statusRestrictedFg, background: V3_TOKENS.statusRestrictedBg, minRatio: 4.5 },

  // D6 Evidence grade badges (A-D)
  { name: "Evidence grade A", foreground: V3_TOKENS.gradeAFg, background: V3_TOKENS.gradeABg, minRatio: 4.5 },
  { name: "Evidence grade B", foreground: V3_TOKENS.gradeBFg, background: V3_TOKENS.gradeBBg, minRatio: 4.5 },
  { name: "Evidence grade C", foreground: V3_TOKENS.gradeCFg, background: V3_TOKENS.gradeCBg, minRatio: 4.5 },
  { name: "Evidence grade D", foreground: V3_TOKENS.gradeDFg, background: V3_TOKENS.gradeDBg, minRatio: 4.5 },

  // Active evidence ladder rung
  { name: "Active ladder text on secondary surface", foreground: V3_TOKENS.ink, background: V3_TOKENS.secondarySurface, minRatio: 4.5 },
  { name: "Primary text on sky tint", foreground: V3_TOKENS.primaryHover, background: V3_TOKENS.skyTint, minRatio: 4.5 },
];
