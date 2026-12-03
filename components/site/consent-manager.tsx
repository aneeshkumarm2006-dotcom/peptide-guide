"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import {
  isAnalyticsConfigured,
  isBannerVisible,
  normalizeAnalyticsIds,
  shouldLoadClarity,
  shouldLoadGoogleAnalytics,
  type AnalyticsIds,
  type ConsentChoice,
  type ConsentState,
} from "@/lib/consent/consent";
import {
  closeConsentSettings,
  getConsentSnapshot,
  getServerConsentSnapshot,
  pushConsentDefaultDenied,
  pushConsentUpdate,
  setConsent,
  subscribeConsent,
  withdrawAnalytics,
} from "@/lib/consent/store";

/** Loaded only after consent, so visitors who decline never download it. */
const AnalyticsLoaders = dynamic(
  () =>
    import("@/components/site/analytics-loaders").then(
      (mod) => mod.AnalyticsLoaders,
    ),
  { ssr: false },
);

interface ConsentManagerProps {
  /** `NEXT_PUBLIC_GA_ID`. Blank or malformed means GA4 never loads. */
  gaId?: string;
  /** `NEXT_PUBLIC_CLARITY_ID`. Blank or malformed means Clarity never loads. */
  clarityId?: string;
}

/**
 * Consent banner plus the consent-gated analytics loaders (techstack §10).
 *
 * - Renders nothing when neither ID is configured: no banner, no scripts.
 * - Consent Mode v2 starts at "denied" for every visitor; GA4 and Clarity only
 *   mount after the visitor accepts.
 * - The banner is a small fixed panel, not a modal: the page behind it stays usable.
 */
export function ConsentManager({ gaId, clarityId }: ConsentManagerProps) {
  const ids = normalizeAnalyticsIds({ gaId, clarityId });
  if (!isAnalyticsConfigured(ids)) {
    return null;
  }
  return <ConsentManagerInner ids={ids} />;
}

function ConsentManagerInner({ ids }: { ids: AnalyticsIds }) {
  const snapshot = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getServerConsentSnapshot,
  );
  const visible = isBannerVisible({
    ready: snapshot.ready,
    configured: true,
    state: snapshot.state,
    reopened: snapshot.reopened,
  });

  const loadGa = shouldLoadGoogleAnalytics(snapshot.state, ids);
  const loadClarity = shouldLoadClarity(snapshot.state, ids);

  return (
    <>
      {/* Sibling order matters: this effect must run before GoogleAnalytics mounts. */}
      <GoogleConsentSignals state={snapshot.state} ids={ids} />
      {loadGa || loadClarity ? (
        <AnalyticsLoaders
          gaId={loadGa ? ids.gaId : undefined}
          clarityId={loadClarity ? ids.clarityId : undefined}
        />
      ) : null}
      {visible ? (
        <ConsentBanner current={snapshot.state} reopened={snapshot.reopened} />
      ) : null}
    </>
  );
}

/**
 * Keeps Google Consent Mode v2 in step with the stored choice.
 * Runs `default denied` first, then `update` when the visitor has accepted, and
 * cleans up when a previously granted choice is withdrawn.
 */
function GoogleConsentSignals({
  state,
  ids,
}: {
  state: ConsentState;
  ids: AnalyticsIds;
}) {
  const wasGranted = useRef(false);
  const defaultsSet = useRef(false);

  useEffect(() => {
    if (!defaultsSet.current) {
      defaultsSet.current = true;
      pushConsentDefaultDenied();
    }
    if (state === null) {
      return;
    }
    pushConsentUpdate(state);
    if (state === "granted") {
      wasGranted.current = true;
      if (ids.gaId) {
        window[`ga-disable-${ids.gaId}`] = false;
      }
    } else if (wasGranted.current) {
      wasGranted.current = false;
      withdrawAnalytics(ids);
    }
  }, [state, ids]);

  return null;
}

function ConsentBanner({
  current,
  reopened,
}: {
  current: ConsentState;
  reopened: boolean;
}) {
  const titleId = useId();
  const descId = useId();
  const firstButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Only pull focus when the visitor asked for the panel from the footer link.
    if (reopened) {
      firstButtonRef.current?.focus();
    }
  }, [reopened]);

  function returnFocusToTrigger() {
    if (reopened) {
      document
        .querySelector<HTMLElement>("[data-cookie-settings-trigger]")
        ?.focus();
    }
  }

  function choose(choice: ConsentChoice) {
    setConsent(choice);
    returnFocusToTrigger();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && reopened) {
      closeConsentSettings();
      returnFocusToTrigger();
    }
  }

  return (
    <section
      role="region"
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-testid="consent-banner"
      onKeyDown={handleKeyDown}
      className="fixed inset-x-3 bottom-3 z-[80] rounded-2xl border border-border bg-card p-4 shadow-[0_18px_44px_-20px_rgba(12,26,36,0.34)] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[min(400px,calc(100vw-2.5rem))] sm:p-5"
    >
      <h2
        id={titleId}
        className="font-serif text-[17px] font-normal leading-[1.2] tracking-[-0.01em] text-ink"
      >
        Analytics cookies
      </h2>
      <p
        id={descId}
        className="mt-1.5 text-[13.5px] leading-[1.5] text-body sm:text-[14px]"
      >
        We would like to count which pages get read, using Google Analytics and
        Microsoft Clarity. Both stay off unless you accept, and the site works
        the same either way.{" "}
        <Link
          href="/privacy"
          prefetch={false}
          className="text-primary underline underline-offset-4 hover:text-primary-hover"
        >
          Privacy policy
        </Link>
        {current ? (
          <span data-testid="consent-current" className="block pt-1.5 text-eyebrow">
            {current === "granted"
              ? "Right now: analytics on."
              : "Right now: analytics off."}
          </span>
        ) : null}
      </p>
      <div className="mt-3.5 flex gap-2.5">
        <button
          ref={firstButtonRef}
          type="button"
          onClick={() => choose("granted")}
          data-testid="consent-accept"
          className="btn btn-dark btn-sm flex-1 sm:flex-none"
        >
          Accept analytics
        </button>
        <button
          type="button"
          onClick={() => choose("denied")}
          data-testid="consent-decline"
          className="btn btn-light btn-sm flex-1 sm:flex-none"
        >
          Decline
        </button>
      </div>
    </section>
  );
}
