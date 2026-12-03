"use client";

import { isAnalyticsConfigured, normalizeAnalyticsIds } from "@/lib/consent/consent";
import { reopenConsentSettings } from "@/lib/consent/store";

interface CookieSettingsLinkProps {
  gaId?: string;
  clarityId?: string;
  className?: string;
}

/**
 * Footer control that reopens the consent banner. It renders only when GA4 or
 * Clarity is configured, because with blank IDs there is nothing to consent to.
 */
export function CookieSettingsLink({
  gaId,
  clarityId,
  className,
}: CookieSettingsLinkProps) {
  if (!isAnalyticsConfigured(normalizeAnalyticsIds({ gaId, clarityId }))) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={reopenConsentSettings}
      data-cookie-settings-trigger=""
      className={
        className ??
        "cursor-pointer underline decoration-border underline-offset-4 transition-colors hover:text-primary"
      }
    >
      Cookie settings
    </button>
  );
}
