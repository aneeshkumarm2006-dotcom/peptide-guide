"use client";

import { useEffect, useRef, useState } from "react";
import { getPublicEnv } from "@/lib/env-client";
import { cn } from "@/lib/utils";

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "flexible" | "compact";
  appearance?: "always" | "execute" | "interaction-only";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: (errorCode?: string) => void;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: TurnstileRenderOptions,
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstileApi(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile requires a browser environment"));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );

    const resolveIfReady = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
      } else {
        turnstileScriptPromise = null;
        reject(new Error("Turnstile API did not initialize"));
      }
    };

    if (existing) {
      if (existing.dataset.loaded === "true") {
        resolveIfReady();
        return;
      }
      existing.addEventListener("load", resolveIfReady, { once: true });
      existing.addEventListener(
        "error",
        () => {
          turnstileScriptPromise = null;
          reject(new Error("Failed to load Cloudflare Turnstile script"));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener(
      "load",
      () => {
        script.dataset.loaded = "true";
        resolveIfReady();
      },
      { once: true },
    );
    script.addEventListener(
      "error",
      () => {
        turnstileScriptPromise = null;
        reject(new Error("Failed to load Cloudflare Turnstile script"));
      },
      { once: true },
    );
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export interface TurnstileWidgetProps {
  /** Only mounts the Cloudflare script & widget once true (keeps initial page loads light). */
  enabled?: boolean;
  /** Incrementing this counter resets the widget for a fresh single-use token. */
  resetKey?: number;
  size?: "normal" | "flexible" | "compact";
  appearance?: "always" | "execute" | "interaction-only";
  onTokenChange: (token: string) => void;
  onStatusChange?: (status: "idle" | "loading" | "ready" | "error") => void;
  className?: string;
}

export function TurnstileWidget({
  enabled = true,
  resetKey = 0,
  size = "flexible",
  appearance = "always",
  onTokenChange,
  onStatusChange,
  className,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const onStatusChangeRef = useRef(onStatusChange);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">(
    "idle",
  );

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
    onStatusChangeRef.current = onStatusChange;
  });

  const siteKey = getPublicEnv().NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  useEffect(() => {
    if (!enabled || !siteKey) {
      return;
    }

    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    const updateStatus = (next: "idle" | "loading" | "ready" | "error") => {
      if (cancelled) return;
      setStatus(next);
      onStatusChangeRef.current?.(next);
    };

    updateStatus("loading");

    void loadTurnstileApi()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        // Ensure a clean container before rendering.
        containerRef.current.innerHTML = "";
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: siteKey,
          theme: "light",
          size,
          appearance,
          callback: (token: string) => {
            if (cancelled) return;
            onTokenChangeRef.current(token);
            updateStatus("ready");
          },
          "expired-callback": () => {
            if (cancelled) return;
            onTokenChangeRef.current("");
            updateStatus("loading");
          },
          "error-callback": () => {
            if (cancelled) return;
            onTokenChangeRef.current("");
            updateStatus("error");
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        onTokenChangeRef.current("");
        updateStatus("error");
      });

    return () => {
      cancelled = true;
      const widgetId = widgetIdRef.current;
      widgetIdRef.current = null;
      if (widgetId && typeof window !== "undefined" && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // Ignore cleanup errors if DOM node is already detached.
        }
      }
    };
  }, [enabled, siteKey, size, appearance]);

  // Reset existing widget to obtain a fresh single-use token after submission.
  useEffect(() => {
    if (resetKey === 0 || !enabled) return;
    const widgetId = widgetIdRef.current;
    if (widgetId && typeof window !== "undefined" && window.turnstile) {
      onTokenChangeRef.current("");
      setStatus("loading");
      onStatusChangeRef.current?.("loading");
      try {
        window.turnstile.reset(widgetId);
      } catch {
        // Ignore reset failure if widget is tearing down.
      }
    }
  }, [resetKey, enabled]);

  if (!enabled || !siteKey) {
    return null;
  }

  return (
    <div
      data-turnstile-widget="true"
      data-turnstile-status={status}
      className={cn("min-h-[65px]", className)}
    >
      <div ref={containerRef} />
      {status === "error" ? (
        <p role="alert" className="mt-1.5 text-[12.5px] text-destructive">
          Verification widget could not load. Check your connection and try
          again.
        </p>
      ) : null}
    </div>
  );
}
