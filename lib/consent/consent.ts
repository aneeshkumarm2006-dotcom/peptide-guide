/**
 * Pure consent logic (techstack §10). No React, no DOM: everything here is unit
 * tested. The browser glue lives in `store.ts` and `components/site/consent-manager.tsx`.
 *
 * Model: one first-party cookie, `mpg_consent`, holding "granted" or "denied".
 * Until a visitor chooses, Google Consent Mode v2 stays at its denied default and
 * neither GA4 nor Clarity is loaded.
 */

export const CONSENT_COOKIE_NAME = "mpg_consent" as const;

/** Choice is remembered for 180 days, then the banner asks again. */
export const CONSENT_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

export const CONSENT_CHOICES = ["granted", "denied"] as const;
export type ConsentChoice = (typeof CONSENT_CHOICES)[number];

/** `null` means the visitor has not chosen yet. */
export type ConsentState = ConsentChoice | null;

/** Google Consent Mode v2 signal names (all four are required by Google). */
export type ConsentModeSignals = {
  ad_storage: "granted" | "denied";
  ad_user_data: "granted" | "denied";
  ad_personalization: "granted" | "denied";
  analytics_storage: "granted" | "denied";
};

/** Default for every visitor, set before any Google tag can load. */
export const CONSENT_MODE_DEFAULT_DENIED: ConsentModeSignals = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "denied",
};

/**
 * What "Accept analytics" grants. The site runs no ads, so the three ad signals
 * stay denied even after consent.
 */
export const CONSENT_MODE_ANALYTICS_GRANTED: ConsentModeSignals = {
  ...CONSENT_MODE_DEFAULT_DENIED,
  analytics_storage: "granted",
};

export function consentModeSignalsFor(choice: ConsentChoice): ConsentModeSignals {
  return choice === "granted"
    ? CONSENT_MODE_ANALYTICS_GRANTED
    : CONSENT_MODE_DEFAULT_DENIED;
}

/** GA4 measurement IDs look like `G-ABC123XYZ`. Anything else is ignored. */
const GA_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;
/** Clarity project IDs are short lowercase alphanumeric strings. */
const CLARITY_ID_PATTERN = /^[a-z0-9]{4,20}$/;

/**
 * IDs are interpolated into inline scripts, so they are checked against a strict
 * pattern first. A malformed or blank value counts as "not configured".
 */
export function normalizeGaId(raw: string | null | undefined): string | undefined {
  const trimmed = raw?.trim();
  return trimmed && GA_ID_PATTERN.test(trimmed) ? trimmed : undefined;
}

export function normalizeClarityId(
  raw: string | null | undefined,
): string | undefined {
  const trimmed = raw?.trim();
  return trimmed && CLARITY_ID_PATTERN.test(trimmed) ? trimmed : undefined;
}

export interface AnalyticsIds {
  gaId?: string;
  clarityId?: string;
}

export function normalizeAnalyticsIds(raw: {
  gaId?: string | null;
  clarityId?: string | null;
}): AnalyticsIds {
  return {
    gaId: normalizeGaId(raw.gaId),
    clarityId: normalizeClarityId(raw.clarityId),
  };
}

/** The banner and the footer link exist only when something needs consent. */
export function isAnalyticsConfigured(ids: AnalyticsIds): boolean {
  return Boolean(ids.gaId || ids.clarityId);
}

export function shouldLoadGoogleAnalytics(
  state: ConsentState,
  ids: AnalyticsIds,
): boolean {
  return state === "granted" && Boolean(ids.gaId);
}

export function shouldLoadClarity(
  state: ConsentState,
  ids: AnalyticsIds,
): boolean {
  return state === "granted" && Boolean(ids.clarityId);
}

/** The banner shows until a choice exists, or when the footer link reopens it. */
export function isBannerVisible(input: {
  ready: boolean;
  configured: boolean;
  state: ConsentState;
  reopened: boolean;
}): boolean {
  if (!input.ready || !input.configured) {
    return false;
  }
  return input.state === null || input.reopened;
}

/** Reads `mpg_consent` out of a `document.cookie` or `Cookie` header string. */
export function parseConsentCookie(
  cookieHeader: string | null | undefined,
): ConsentState {
  if (!cookieHeader) {
    return null;
  }
  for (const rawPair of cookieHeader.split(";")) {
    const eqIndex = rawPair.indexOf("=");
    if (eqIndex <= 0) continue;
    if (rawPair.slice(0, eqIndex).trim() !== CONSENT_COOKIE_NAME) continue;

    const rawValue = rawPair.slice(eqIndex + 1).trim();
    let decoded = rawValue;
    try {
      decoded = decodeURIComponent(rawValue);
    } catch {
      decoded = rawValue;
    }
    return decoded === "granted" || decoded === "denied" ? decoded : null;
  }
  return null;
}

export function serializeConsentCookie(
  choice: ConsentChoice,
  options: { secure?: boolean } = {},
): string {
  const parts = [
    `${CONSENT_COOKIE_NAME}=${choice}`,
    `Max-Age=${CONSENT_MAX_AGE_SECONDS}`,
    "Path=/",
    "SameSite=Lax",
  ];
  if (options.secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

/**
 * Names of cookies that Google Analytics or Clarity may have set. Used to clear
 * them when a visitor withdraws consent. `mpg_consent` and `mpg_nl` never match.
 */
const ANALYTICS_COOKIE_PATTERNS: readonly RegExp[] = [
  /^_ga$/,
  /^_ga_[A-Z0-9]+$/,
  /^_gid$/,
  /^_gat(_.*)?$/,
  /^_gac_.+$/,
  /^_gcl_.+$/,
  /^_clck$/,
  /^_clsk$/,
  /^CLID$/,
  /^ANONCHK$/,
  /^MUID$/,
  /^SM$/,
  /^SRM_B$/,
];

export function isAnalyticsCookieName(name: string): boolean {
  return ANALYTICS_COOKIE_PATTERNS.some((pattern) => pattern.test(name));
}

export function listAnalyticsCookieNames(
  cookieHeader: string | null | undefined,
): string[] {
  if (!cookieHeader) {
    return [];
  }
  const names: string[] = [];
  for (const rawPair of cookieHeader.split(";")) {
    const eqIndex = rawPair.indexOf("=");
    const name = (eqIndex === -1 ? rawPair : rawPair.slice(0, eqIndex)).trim();
    if (name && isAnalyticsCookieName(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `example.com` -> [`example.com`, `.example.com`]; single-label hosts return []. */
export function cookieDomainCandidates(hostname: string): string[] {
  const host = hostname.trim().toLowerCase();
  if (!host || host === "localhost" || /^[\d.]+$/.test(host) || host.includes(":")) {
    return [];
  }
  const labels = host.split(".");
  const candidates: string[] = [];
  for (let start = 0; start < labels.length - 1; start += 1) {
    const domain = labels.slice(start).join(".");
    candidates.push(domain, `.${domain}`);
  }
  return candidates;
}

/**
 * Inline snippet that boots Microsoft Clarity and tells it analytics storage is
 * granted. Only ever rendered after consent. `id` must come from
 * `normalizeClarityId`, which restricts it to `[a-z0-9]`.
 */
export function buildClarityBootstrap(id: string): string {
  return [
    "(function(c,l,a,r,i,t,y){",
    "c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};",
    "t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;",
    "y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);",
    `})(window,document,'clarity','script','${id}');`,
    "window.clarity('consentv2',{ad_Storage:'denied',analytics_Storage:'granted'});",
  ].join("");
}
