import type { RedirectRuleDTO } from "@/lib/data/types";

interface ProxyRedirectCacheState {
  rules: Map<string, RedirectRuleDTO>;
  fetchedAt: number;
  inFlight: Promise<Map<string, RedirectRuleDTO>> | null;
}

declare global {
  var __mpgProxyRedirectCache: ProxyRedirectCacheState | undefined;
}

const DEFAULT_TTL_MS = 60_000;

function isInternalRedirectPath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
  );
}

function getState(): ProxyRedirectCacheState {
  if (!globalThis.__mpgProxyRedirectCache) {
    globalThis.__mpgProxyRedirectCache = {
      rules: new Map(),
      fetchedAt: 0,
      inFlight: null,
    };
  }
  return globalThis.__mpgProxyRedirectCache;
}

export function clearProxyRedirectCache(): void {
  const state = getState();
  state.rules = new Map();
  state.fetchedAt = 0;
  state.inFlight = null;
}

export function setProxyRedirectCache(
  rules: ReadonlyArray<RedirectRuleDTO>,
  now = Date.now(),
): Map<string, RedirectRuleDTO> {
  const map = new Map<string, RedirectRuleDTO>();
  for (const rule of rules) {
    map.set(rule.from, rule);
  }
  const state = getState();
  state.rules = map;
  state.fetchedAt = now;
  return map;
}

export function getCachedProxyRedirectMap(
  ttlMs = DEFAULT_TTL_MS,
  now = Date.now(),
): Map<string, RedirectRuleDTO> | null {
  const state = getState();
  if (state.fetchedAt > 0 && now - state.fetchedAt < ttlMs) {
    return state.rules;
  }
  return null;
}

/**
 * Loads the redirect map for `proxy.ts` from our Next-cached internal endpoint
 * (`/api/internal/redirects`, backed by `'use cache'` + `cacheTag('redirects')`).
 * Keeps an in-process map with a short TTL so hot requests avoid both DB reads
 * and loopback HTTP calls, while `revalidateRedirects()` clears it immediately.
 */
export async function loadProxyRedirectMap(
  origin: string,
  ttlMs = DEFAULT_TTL_MS,
): Promise<Map<string, RedirectRuleDTO>> {
  const fresh = getCachedProxyRedirectMap(ttlMs);
  if (fresh) {
    return fresh;
  }

  const state = getState();
  if (state.inFlight) {
    return state.inFlight;
  }

  state.inFlight = (async () => {
    try {
      const response = await fetch(`${origin}/api/internal/redirects`, {
        headers: {
          "x-mpg-internal-redirects": "1",
        },
        signal: AbortSignal.timeout(2_500),
      });

      if (!response.ok) {
        return state.rules;
      }

      const payload = (await response.json()) as {
        redirects?: RedirectRuleDTO[];
      };

      if (!Array.isArray(payload.redirects)) {
        return state.rules;
      }

      // Defence in depth: the origin comes from the request, so only accept
      // internal paths. This stops a spoofed Host from turning the cache into
      // an open redirect (the redirect schema already forces internal paths).
      const internalRules = payload.redirects.filter(
        (rule) =>
          isInternalRedirectPath(rule?.from) && isInternalRedirectPath(rule?.to),
      );
      return setProxyRedirectCache(internalRules);
    } catch {
      // Fail open on transient startup/network errors; never break public pages.
      return state.rules;
    } finally {
      state.inFlight = null;
    }
  })();

  return state.inFlight;
}
