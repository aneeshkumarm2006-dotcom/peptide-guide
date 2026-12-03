import { describe, expect, it } from "vitest";
import {
  CONSENT_COOKIE_NAME,
  CONSENT_MAX_AGE_SECONDS,
  CONSENT_MODE_ANALYTICS_GRANTED,
  CONSENT_MODE_DEFAULT_DENIED,
  buildClarityBootstrap,
  consentModeSignalsFor,
  cookieDomainCandidates,
  isAnalyticsConfigured,
  isAnalyticsCookieName,
  isBannerVisible,
  listAnalyticsCookieNames,
  normalizeAnalyticsIds,
  normalizeClarityId,
  normalizeGaId,
  parseConsentCookie,
  serializeConsentCookie,
  shouldLoadClarity,
  shouldLoadGoogleAnalytics,
} from "@/lib/consent/consent";

const DUMMY_IDS = { gaId: "G-TEST123456", clarityId: "testclar1" } as const;

describe("Consent Mode v2 signals", () => {
  it("denies all four signals by default", () => {
    expect(CONSENT_MODE_DEFAULT_DENIED).toEqual({
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
    });
  });

  it("grants analytics storage only, since the site runs no ads", () => {
    expect(CONSENT_MODE_ANALYTICS_GRANTED.analytics_storage).toBe("granted");
    expect(CONSENT_MODE_ANALYTICS_GRANTED.ad_storage).toBe("denied");
    expect(CONSENT_MODE_ANALYTICS_GRANTED.ad_user_data).toBe("denied");
    expect(CONSENT_MODE_ANALYTICS_GRANTED.ad_personalization).toBe("denied");
    expect(consentModeSignalsFor("granted")).toBe(CONSENT_MODE_ANALYTICS_GRANTED);
    expect(consentModeSignalsFor("denied")).toBe(CONSENT_MODE_DEFAULT_DENIED);
  });
});

describe("analytics ID validation", () => {
  it("accepts well-formed GA4 and Clarity IDs", () => {
    expect(normalizeGaId("G-ABC123XYZ9")).toBe("G-ABC123XYZ9");
    expect(normalizeGaId("  G-ABC123XYZ9 ")).toBe("G-ABC123XYZ9");
    expect(normalizeClarityId("abcd1234ef")).toBe("abcd1234ef");
  });

  it("treats blank, missing and malformed values as not configured", () => {
    for (const value of [undefined, null, "", "   ", "UA-12345-1", "g-lower123", "G-"]) {
      expect(normalizeGaId(value)).toBeUndefined();
    }
    for (const value of [undefined, null, "", "AB", "has space", "x');alert(1);('"]) {
      expect(normalizeClarityId(value)).toBeUndefined();
    }
  });

  it("reports configured only when at least one ID survives validation", () => {
    expect(isAnalyticsConfigured(normalizeAnalyticsIds({}))).toBe(false);
    expect(
      isAnalyticsConfigured(normalizeAnalyticsIds({ gaId: "", clarityId: "" })),
    ).toBe(false);
    expect(isAnalyticsConfigured(normalizeAnalyticsIds({ gaId: "nope" }))).toBe(false);
    expect(isAnalyticsConfigured(normalizeAnalyticsIds({ gaId: "G-TEST123456" }))).toBe(true);
    expect(isAnalyticsConfigured(normalizeAnalyticsIds({ clarityId: "testclar1" }))).toBe(true);
  });
});

describe("consent gating of GA4 and Clarity", () => {
  it("loads nothing until the visitor accepts", () => {
    expect(shouldLoadGoogleAnalytics(null, DUMMY_IDS)).toBe(false);
    expect(shouldLoadGoogleAnalytics("denied", DUMMY_IDS)).toBe(false);
    expect(shouldLoadClarity(null, DUMMY_IDS)).toBe(false);
    expect(shouldLoadClarity("denied", DUMMY_IDS)).toBe(false);
  });

  it("loads each tool after consent, and only when its ID is set", () => {
    expect(shouldLoadGoogleAnalytics("granted", DUMMY_IDS)).toBe(true);
    expect(shouldLoadClarity("granted", DUMMY_IDS)).toBe(true);
    expect(shouldLoadGoogleAnalytics("granted", { clarityId: "testclar1" })).toBe(false);
    expect(shouldLoadClarity("granted", { gaId: "G-TEST123456" })).toBe(false);
    expect(shouldLoadGoogleAnalytics("granted", {})).toBe(false);
    expect(shouldLoadClarity("granted", {})).toBe(false);
  });
});

describe("banner visibility", () => {
  const base = { ready: true, configured: true, state: null, reopened: false } as const;

  it("shows for a first-time visitor once the cookie has been read", () => {
    expect(isBannerVisible(base)).toBe(true);
  });

  it("stays hidden before hydration and when nothing is configured", () => {
    expect(isBannerVisible({ ...base, ready: false })).toBe(false);
    expect(isBannerVisible({ ...base, configured: false })).toBe(false);
    expect(isBannerVisible({ ...base, configured: false, reopened: true })).toBe(false);
  });

  it("hides after a choice, and returns when the footer link reopens it", () => {
    expect(isBannerVisible({ ...base, state: "granted" })).toBe(false);
    expect(isBannerVisible({ ...base, state: "denied" })).toBe(false);
    expect(isBannerVisible({ ...base, state: "denied", reopened: true })).toBe(true);
  });
});

describe("mpg_consent cookie", () => {
  it("parses granted, denied, absent and unknown values", () => {
    expect(parseConsentCookie(undefined)).toBeNull();
    expect(parseConsentCookie(null)).toBeNull();
    expect(parseConsentCookie("")).toBeNull();
    expect(parseConsentCookie("theme=light; mpg_nl=closed")).toBeNull();
    expect(parseConsentCookie(`${CONSENT_COOKIE_NAME}=granted`)).toBe("granted");
    expect(parseConsentCookie(`a=1; ${CONSENT_COOKIE_NAME}=denied; b=2`)).toBe("denied");
    expect(parseConsentCookie(`${CONSENT_COOKIE_NAME}=maybe`)).toBeNull();
    expect(parseConsentCookie(`=oops; ${CONSENT_COOKIE_NAME}=granted`)).toBe("granted");
    expect(parseConsentCookie(`${CONSENT_COOKIE_NAME}=%E0%A4%A`)).toBeNull();
    expect(parseConsentCookie(`${CONSENT_COOKIE_NAME}=%67ranted`)).toBe("granted");
  });

  it("serializes with a 180 day lifetime, Lax, and Secure only on request", () => {
    const plain = serializeConsentCookie("granted");
    expect(plain).toBe(
      `mpg_consent=granted; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax`,
    );
    expect(CONSENT_MAX_AGE_SECONDS).toBe(180 * 24 * 60 * 60);
    expect(serializeConsentCookie("denied", { secure: true })).toContain("; Secure");
    expect(serializeConsentCookie("denied", { secure: false })).not.toContain("Secure");
  });
});

describe("analytics cookie cleanup", () => {
  it("recognises GA and Clarity cookie names and nothing else", () => {
    for (const name of ["_ga", "_ga_ABC123", "_gid", "_gat", "_gat_gtag_G_1", "_gcl_au", "_clck", "_clsk", "CLID", "MUID"]) {
      expect(isAnalyticsCookieName(name)).toBe(true);
    }
    for (const name of ["mpg_consent", "mpg_nl", "session", "_gallery", "ga"]) {
      expect(isAnalyticsCookieName(name)).toBe(false);
    }
  });

  it("lists only analytics cookies from a cookie header", () => {
    expect(listAnalyticsCookieNames(undefined)).toEqual([]);
    expect(listAnalyticsCookieNames("")).toEqual([]);
    expect(
      listAnalyticsCookieNames("mpg_consent=granted; _ga=GA1.1; flag; _clck=x; mpg_nl=closed"),
    ).toEqual(["_ga", "_clck"]);
  });

  it("builds parent-domain candidates, skipping localhost and IPs", () => {
    expect(cookieDomainCandidates("www.example.com")).toEqual([
      "www.example.com",
      ".www.example.com",
      "example.com",
      ".example.com",
    ]);
    expect(cookieDomainCandidates("example.com")).toEqual(["example.com", ".example.com"]);
    expect(cookieDomainCandidates("localhost")).toEqual([]);
    expect(cookieDomainCandidates("127.0.0.1")).toEqual([]);
    expect(cookieDomainCandidates("[::1]")).toEqual([]);
    expect(cookieDomainCandidates("")).toEqual([]);
  });
});

describe("Clarity bootstrap", () => {
  it("loads the tag from clarity.ms with the given ID and sends consent v2", () => {
    const script = buildClarityBootstrap("testclar1");
    expect(script).toContain("https://www.clarity.ms/tag/");
    expect(script).toContain("'clarity','script','testclar1'");
    expect(script).toContain("consentv2");
    expect(script).toContain("analytics_Storage:'granted'");
    expect(script).toContain("ad_Storage:'denied'");
  });
});
