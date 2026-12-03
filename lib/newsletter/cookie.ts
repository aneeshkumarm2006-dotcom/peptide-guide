export const MPG_NL_COOKIE_NAME = "mpg_nl" as const;

/** Closed popup stays suppressed for 30 days (techstack §9). */
export const MPG_NL_CLOSED_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/**
 * Subscribed state stays suppressed permanently (capped at 400 days per
 * RFC 6265bis browser cookie lifetime ceiling).
 */
export const MPG_NL_SUBSCRIBED_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

export const MPG_NL_COOKIE_VALUES = ["closed", "subscribed"] as const;
export type NewsletterCookieValue = (typeof MPG_NL_COOKIE_VALUES)[number];
export type NewsletterCookieState = NewsletterCookieValue | null;

/** Parses the `mpg_nl` cookie value from a `document.cookie` or `Cookie` header string. */
export function parseNewsletterCookie(
  cookieHeader: string | null | undefined,
): NewsletterCookieState {
  if (!cookieHeader) {
    return null;
  }

  const pairs = cookieHeader.split(";");
  for (const rawPair of pairs) {
    const eqIndex = rawPair.indexOf("=");
    if (eqIndex <= 0) continue;
    const name = rawPair.slice(0, eqIndex).trim();
    if (name !== MPG_NL_COOKIE_NAME) continue;

    const rawValue = rawPair.slice(eqIndex + 1).trim();
    let decoded = rawValue;
    try {
      decoded = decodeURIComponent(rawValue);
    } catch {
      decoded = rawValue;
    }

    if (decoded === "closed" || decoded === "subscribed") {
      return decoded;
    }
    return null;
  }

  return null;
}

/**
 * Returns true if a given pathname is eligible for the newsletter popup.
 * Never shown on `/admin` or transactional `/newsletter/*` routes.
 */
export function isNewsletterPopupEligiblePath(
  pathname: string | null | undefined,
): boolean {
  if (!pathname) return true;
  const trimmed = pathname.trim();
  if (
    trimmed === "/admin" ||
    trimmed.startsWith("/admin/") ||
    trimmed === "/newsletter" ||
    trimmed.startsWith("/newsletter/")
  ) {
    return false;
  }
  return true;
}

/**
 * Determines whether the newsletter popup should open for a visitor based on
 * the `mpg_nl` cookie and current pathname.
 */
export function shouldShowNewsletterPopup(
  cookieHeader: string | null | undefined,
  pathname?: string | null,
): boolean {
  if (!isNewsletterPopupEligiblePath(pathname)) {
    return false;
  }
  return parseNewsletterCookie(cookieHeader) === null;
}

export function getNewsletterCookieMaxAge(
  value: NewsletterCookieValue,
): number {
  return value === "subscribed"
    ? MPG_NL_SUBSCRIBED_MAX_AGE_SECONDS
    : MPG_NL_CLOSED_MAX_AGE_SECONDS;
}

/** Serializes a `mpg_nl` cookie assignment string for browser `document.cookie`. */
export function serializeNewsletterCookie(
  value: NewsletterCookieValue,
  options: { secure?: boolean } = {},
): string {
  const maxAge = getNewsletterCookieMaxAge(value);
  const parts = [
    `${MPG_NL_COOKIE_NAME}=${value}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "SameSite=Lax",
  ];
  if (options.secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

/** Writes the `mpg_nl` cookie in the browser and dispatches an in-tab sync event. */
export function writeBrowserNewsletterCookie(
  value: NewsletterCookieValue,
): void {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:";
  document.cookie = serializeNewsletterCookie(value, { secure });
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("mpg:newsletter-cookie", { detail: { value } }),
    );
  }
}
