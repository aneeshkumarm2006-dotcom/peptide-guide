import { getServerEnv } from "@/lib/env";

export const TURNSTILE_SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify" as const;

export interface TurnstileVerifyResult {
  ok: boolean;
  errorCodes: string[];
  error?: string;
  mocked?: boolean;
}

interface CloudflareSiteverifyResponse {
  success?: boolean;
  "error-codes"?: unknown;
}

export interface VerifyTurnstileOptions {
  token: string;
  remoteIp?: string | null;
  secretKey?: string;
  nodeEnv?: "development" | "test" | "production";
  fetchImpl?: typeof fetch;
}

/**
 * Verifies a Cloudflare Turnstile token server-side against Cloudflare's
 * siteverify endpoint. If the network is unreachable, falls back to a mock
 * pass strictly behind `NODE_ENV === "test"`.
 */
export async function verifyTurnstileToken(
  options: VerifyTurnstileOptions,
): Promise<TurnstileVerifyResult> {
  const token = options.token.trim();
  if (!token) {
    return {
      ok: false,
      errorCodes: ["missing-input-response"],
      error: "Please complete the verification check and try again.",
    };
  }

  const env = options.secretKey !== undefined || options.nodeEnv !== undefined
    ? null
    : getServerEnv();
  const secretKey = options.secretKey ?? env?.TURNSTILE_SECRET_KEY;
  const nodeEnv = options.nodeEnv ?? env?.NODE_ENV ?? "development";

  if (!secretKey || secretKey.trim().length === 0) {
    if (nodeEnv === "test") {
      return { ok: true, errorCodes: [], mocked: true };
    }
    return {
      ok: false,
      errorCodes: ["missing-input-secret"],
      error: "Spam verification is not configured. Please try again later.",
    };
  }

  const formBody = new URLSearchParams();
  formBody.set("secret", secretKey);
  formBody.set("response", token);
  if (
    options.remoteIp &&
    options.remoteIp !== "unknown" &&
    options.remoteIp.trim().length > 0
  ) {
    formBody.set("remoteip", options.remoteIp.trim());
  }

  const fetchFn = options.fetchImpl ?? fetch;

  try {
    const response = await fetchFn(TURNSTILE_SITEVERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formBody.toString(),
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        errorCodes: [`http-${response.status}`],
        error: "Verification check could not be completed. Please try again.",
      };
    }

    const payload = (await response.json()) as CloudflareSiteverifyResponse;
    const errorCodes = Array.isArray(payload["error-codes"])
      ? payload["error-codes"].filter(
          (item): item is string => typeof item === "string",
        )
      : [];

    if (payload.success === true) {
      return { ok: true, errorCodes };
    }

    return {
      ok: false,
      errorCodes,
      error:
        "Verification check expired or failed. Please retry the check and submit again.",
    };
  } catch {
    if (nodeEnv === "test") {
      return { ok: true, errorCodes: [], mocked: true };
    }
    return {
      ok: false,
      errorCodes: ["network-error"],
      error: "Verification service could not be reached. Please try again.",
    };
  }
}
