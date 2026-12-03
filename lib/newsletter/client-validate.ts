/**
 * Zod-free pre-checks for the newsletter form. The popup and footer form ship on
 * every page, and importing the zod schema there would add ~55 KB gzipped of
 * validation library to every page load. The server action still validates with
 * zod (`newsletterSubscribeSchema`) and stays the authority; this only gives
 * fast feedback before the round trip.
 */

/** Same text the server schema returns, so the message never changes between layers. */
export const NEWSLETTER_EMAIL_ERROR = "Valid email is required";

/** Mirrors the pattern Zod uses for `z.email()`. */
const EMAIL_PATTERN =
  /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

export function normalizeNewsletterEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isPlausibleEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}

/** Internal path only: `/x` is fine, `//evil.example` and absolute URLs are not. */
export function normalizeSourcePage(pathname: string | null | undefined): string {
  const value = pathname?.trim() ?? "";
  if (!value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value.slice(0, 500);
}
