import { describe, expect, it } from "vitest";
import {
  MPG_NL_CLOSED_MAX_AGE_SECONDS,
  MPG_NL_COOKIE_NAME,
  MPG_NL_SUBSCRIBED_MAX_AGE_SECONDS,
  isNewsletterPopupEligiblePath,
  parseNewsletterCookie,
  serializeNewsletterCookie,
  shouldShowNewsletterPopup,
} from "@/lib/newsletter/cookie";

describe("Newsletter popup mpg_nl cookie policy", () => {
  it("parses closed, subscribed, absent, and unknown cookie values", () => {
    expect(parseNewsletterCookie(undefined)).toBeNull();
    expect(parseNewsletterCookie("")).toBeNull();
    expect(parseNewsletterCookie("other=1; theme=light")).toBeNull();
    expect(parseNewsletterCookie(`${MPG_NL_COOKIE_NAME}=closed`)).toBe("closed");
    expect(
      parseNewsletterCookie(`session=abc; ${MPG_NL_COOKIE_NAME}=subscribed; foo=bar`),
    ).toBe("subscribed");
    expect(parseNewsletterCookie(`${MPG_NL_COOKIE_NAME}=invalid`)).toBeNull();
  });

  it("suppresses popup when closed or subscribed, and never opens on /admin or /newsletter", () => {
    expect(shouldShowNewsletterPopup("", "/")).toBe(true);
    expect(shouldShowNewsletterPopup("", "/peptides/semaglutide")).toBe(true);
    expect(shouldShowNewsletterPopup(`${MPG_NL_COOKIE_NAME}=closed`, "/")).toBe(
      false,
    );
    expect(
      shouldShowNewsletterPopup(`${MPG_NL_COOKIE_NAME}=subscribed`, "/peptides"),
    ).toBe(false);

    expect(isNewsletterPopupEligiblePath("/admin")).toBe(false);
    expect(isNewsletterPopupEligiblePath("/admin/login")).toBe(false);
    expect(isNewsletterPopupEligiblePath("/admin/peptides")).toBe(false);
    expect(isNewsletterPopupEligiblePath("/newsletter/confirm")).toBe(false);
    expect(
      isNewsletterPopupEligiblePath("/newsletter/confirm/unsubscribe"),
    ).toBe(false);

    expect(shouldShowNewsletterPopup("", "/admin")).toBe(false);
    expect(shouldShowNewsletterPopup("", "/admin/messages")).toBe(false);
    expect(shouldShowNewsletterPopup("", "/newsletter/confirm")).toBe(false);
  });

  it("serializes 30-day Max-Age for closed and permanent (400-day ceiling) Max-Age for subscribed", () => {
    expect(MPG_NL_CLOSED_MAX_AGE_SECONDS).toBe(30 * 24 * 60 * 60);
    expect(MPG_NL_SUBSCRIBED_MAX_AGE_SECONDS).toBe(400 * 24 * 60 * 60);

    const closedHttp = serializeNewsletterCookie("closed", { secure: false });
    expect(closedHttp).toBe(
      "mpg_nl=closed; Path=/; Max-Age=2592000; SameSite=Lax",
    );

    const subscribedHttps = serializeNewsletterCookie("subscribed", {
      secure: true,
    });
    expect(subscribedHttps).toBe(
      "mpg_nl=subscribed; Path=/; Max-Age=34560000; SameSite=Lax; Secure",
    );
  });
});
