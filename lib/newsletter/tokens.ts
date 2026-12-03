import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/lib/env";

/** Double opt-in confirmation links expire after 48 hours. */
export const CONFIRM_TOKEN_TTL_MS = 48 * 60 * 60 * 1000;

const DEV_FALLBACK_SIGNING_SECRET = "dev-local-newsletter-signing-secret";

function resolveSigningSecret(explicitSecret?: string): string {
  if (explicitSecret && explicitSecret.trim().length > 0) {
    return explicitSecret;
  }
  const env = getServerEnv();
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim().length > 0) {
    return env.SESSION_SECRET;
  }
  if (env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET is required to sign newsletter unsubscribe tokens in production.",
    );
  }
  return DEV_FALLBACK_SIGNING_SECRET;
}

/** Generates a cryptographically random, single-use confirmation token (48h TTL). */
export function generateConfirmToken(now: Date = new Date()): {
  token: string;
  expiresAt: Date;
} {
  return {
    token: randomBytes(32).toString("base64url"),
    expiresAt: new Date(now.getTime() + CONFIRM_TOKEN_TTL_MS),
  };
}

/** Generates a cryptographically random per-subscriber unsubscribe token. */
export function generateUnsubscribeToken(): string {
  return randomBytes(24).toString("hex");
}

/** Returns true when a confirmation token has no expiry or is past its 48h window. */
export function isConfirmTokenExpired(
  expiresAt: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!expiresAt) return true;
  return expiresAt.getTime() <= now.getTime();
}

function computeUnsubscribeMac(rawToken: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(`mpg-unsub:${rawToken}`).digest();
}

/** Produces an HMAC-SHA256 signed unsubscribe token (`<token>.<signature>`). */
export function signUnsubscribeToken(
  rawToken: string,
  secret?: string,
): string {
  const clean = rawToken.trim();
  if (!clean) {
    throw new Error("Cannot sign an empty unsubscribe token.");
  }
  const key = resolveSigningSecret(secret);
  const sig = computeUnsubscribeMac(clean, key).toString("base64url");
  return `${clean}.${sig}`;
}

export type VerifiedUnsubscribeToken =
  | { valid: true; unsubscribeToken: string }
  | { valid: false };

/** Verifies an HMAC-SHA256 signed unsubscribe token using timing-safe comparison. */
export function verifySignedUnsubscribeToken(
  signedToken: string | null | undefined,
  secret?: string,
): VerifiedUnsubscribeToken {
  if (!signedToken) {
    return { valid: false };
  }
  const trimmed = signedToken.trim();
  const dotIndex = trimmed.indexOf(".");
  if (
    dotIndex <= 0 ||
    dotIndex !== trimmed.lastIndexOf(".") ||
    dotIndex === trimmed.length - 1
  ) {
    return { valid: false };
  }

  const rawToken = trimmed.slice(0, dotIndex);
  const providedSig = trimmed.slice(dotIndex + 1);
  if (rawToken.length < 16 || providedSig.length < 16) {
    return { valid: false };
  }

  const key = resolveSigningSecret(secret);
  const expectedSig = computeUnsubscribeMac(rawToken, key).toString("base64url");
  const providedBytes = Buffer.from(providedSig, "utf8");
  const expectedBytes = Buffer.from(expectedSig, "utf8");
  if (providedBytes.length !== expectedBytes.length) {
    return { valid: false };
  }

  if (!timingSafeEqual(providedBytes, expectedBytes)) {
    return { valid: false };
  }

  return { valid: true, unsubscribeToken: rawToken };
}
