"use client";

import { useCallback, useRef, useState } from "react";
import { getPublicEnv } from "@/lib/env-client";

export type TurnstileWidgetStatus = "idle" | "loading" | "ready" | "error";

interface TokenWaiter {
  resolve: (token: string) => void;
  timerId: number;
}

/**
 * Coordinates lazy Cloudflare Turnstile mounting, fresh single-use token
 * resets between submissions, and race-free awaiting when a user submits
 * while verification is still completing.
 */
export function useTurnstileField(initialEnabled = false) {
  const siteKey = getPublicEnv().NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const [enabled, setEnabled] = useState(initialEnabled);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<TurnstileWidgetStatus>("idle");
  const [resetKey, setResetKey] = useState(0);

  const tokenRef = useRef("");
  const waitersRef = useRef<TokenWaiter[]>([]);

  const flushWaiters = useCallback((resolvedToken: string) => {
    const waiters = waitersRef.current.splice(0);
    for (const waiter of waiters) {
      window.clearTimeout(waiter.timerId);
      waiter.resolve(resolvedToken);
    }
  }, []);

  const handleTokenChange = useCallback(
    (nextToken: string) => {
      tokenRef.current = nextToken;
      setToken(nextToken);
      if (nextToken.length > 0) {
        flushWaiters(nextToken);
      }
    },
    [flushWaiters],
  );

  const handleStatusChange = useCallback(
    (nextStatus: TurnstileWidgetStatus) => {
      setStatus(nextStatus);
      if (nextStatus === "error") {
        flushWaiters("");
      }
    },
    [flushWaiters],
  );

  const activate = useCallback(() => {
    if (!siteKey) return;
    setEnabled(true);
  }, [siteKey]);

  const reset = useCallback(() => {
    tokenRef.current = "";
    setToken("");
    setResetKey((prev) => prev + 1);
  }, []);

  const ensureToken = useCallback(
    (timeoutMs = 10_000): Promise<string> => {
      if (!siteKey) {
        return Promise.resolve("");
      }
      if (tokenRef.current.length > 0) {
        return Promise.resolve(tokenRef.current);
      }

      setEnabled(true);

      return new Promise<string>((resolve) => {
        const timerId = window.setTimeout(() => {
          waitersRef.current = waitersRef.current.filter(
            (w) => w.timerId !== timerId,
          );
          resolve(tokenRef.current);
        }, timeoutMs);

        waitersRef.current.push({ resolve, timerId });
      });
    },
    [siteKey],
  );

  return {
    siteKey,
    enabled,
    token,
    status,
    resetKey,
    activate,
    reset,
    ensureToken,
    handleTokenChange,
    handleStatusChange,
  };
}
