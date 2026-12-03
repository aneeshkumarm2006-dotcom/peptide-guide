"use client";

import {
  CONSENT_MODE_DEFAULT_DENIED,
  consentModeSignalsFor,
  cookieDomainCandidates,
  listAnalyticsCookieNames,
  parseConsentCookie,
  serializeConsentCookie,
  type ConsentChoice,
  type ConsentState,
} from "./consent";

/**
 * Tiny external store for the visitor's consent choice. The banner, the footer
 * "Cookie settings" link and the analytics loaders all read it through
 * `useSyncExternalStore`, so there is no provider and no hydration mismatch:
 * the server snapshot is always "not ready", the browser snapshot reads the cookie.
 */
export interface ConsentSnapshot {
  /** False on the server and during hydration, true once the cookie was read. */
  ready: boolean;
  state: ConsentState;
  /** True while the footer link has reopened the banner. */
  reopened: boolean;
}

const SERVER_SNAPSHOT: ConsentSnapshot = {
  ready: false,
  state: null,
  reopened: false,
};

let snapshot: ConsentSnapshot | null = null;
const listeners = new Set<() => void>();

function emit(next: ConsentSnapshot): void {
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getConsentSnapshot(): ConsentSnapshot {
  if (snapshot === null) {
    snapshot = {
      ready: true,
      state: parseConsentCookie(document.cookie),
      reopened: false,
    };
  }
  return snapshot;
}

export function getServerConsentSnapshot(): ConsentSnapshot {
  return SERVER_SNAPSHOT;
}

/** Stores the choice and closes the banner. */
export function setConsent(choice: ConsentChoice): void {
  document.cookie = serializeConsentCookie(choice, {
    secure: window.location.protocol === "https:",
  });
  emit({ ready: true, state: choice, reopened: false });
}

/** Footer "Cookie settings": reopen the banner without discarding the choice. */
export function reopenConsentSettings(): void {
  const current = getConsentSnapshot();
  emit({ ...current, reopened: true });
}

export function closeConsentSettings(): void {
  const current = getConsentSnapshot();
  emit({ ...current, reopened: false });
}

type GtagFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: GtagFn;
    clarity?: (...args: unknown[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

/**
 * Defines `dataLayer` and `gtag` the way Google's snippet does. gtag.js needs
 * real `arguments` objects in the queue, so a rest-parameter wrapper would break it.
 */
function ensureGtag(): GtagFn {
  window.dataLayer = window.dataLayer ?? [];
  if (!window.gtag) {
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params -- gtag.js reads `arguments` objects from dataLayer
      window.dataLayer?.push(arguments);
    };
  }
  return window.gtag;
}

/** Consent Mode v2 default: everything denied. Safe to call before gtag.js exists. */
export function pushConsentDefaultDenied(): void {
  ensureGtag()("consent", "default", { ...CONSENT_MODE_DEFAULT_DENIED });
}

/** Consent Mode v2 update after the visitor chose. */
export function pushConsentUpdate(choice: ConsentChoice): void {
  ensureGtag()("consent", "update", { ...consentModeSignalsFor(choice) });
}

/**
 * Withdrawal cleanup. Scripts that already ran cannot be unloaded, so stop them
 * from sending (`ga-disable-*`, Clarity `consent` false) and delete their cookies.
 */
export function withdrawAnalytics(ids: {
  gaId?: string;
  clarityId?: string;
}): void {
  if (ids.gaId) {
    window[`ga-disable-${ids.gaId}`] = true;
  }
  if (ids.clarityId && typeof window.clarity === "function") {
    window.clarity("consent", false);
  }
  const hostnames = cookieDomainCandidates(window.location.hostname);
  for (const name of listAnalyticsCookieNames(document.cookie)) {
    document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
    for (const domain of hostnames) {
      document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${domain}; SameSite=Lax`;
    }
  }
}

/** Test helper: forget the cached snapshot so the next read re-parses the cookie. */
export function resetConsentStoreForTests(): void {
  snapshot = null;
  listeners.clear();
}
