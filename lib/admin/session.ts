import {
  getIronSession,
  nextProxyCookies,
  type IronSession,
  type SessionOptions,
} from "iron-session";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";

export const ADMIN_SESSION_COOKIE_NAME = "mpg_admin_session";
/** 8-hour admin session expiry (S4a requirement). */
export const ADMIN_SESSION_TTL_SECONDS = 8 * 60 * 60;
/** Short 5-minute window between password verification and TOTP verification. */
export const PENDING_MFA_TTL_MS = 5 * 60 * 1000;

export interface PendingMfaState {
  adminId: string;
  email: string;
  expiresAt: number;
}

export interface AdminSessionData {
  authenticated?: boolean;
  adminId?: string;
  email?: string;
  issuedAt?: number;
  expiresAt?: number;
  pendingMfa?: PendingMfaState;
}

export interface ValidAdminSession {
  adminId: string;
  email: string;
  issuedAt: number;
  expiresAt: number;
}

export function resolveSessionSecret(override?: string): string {
  const secret = (override ?? process.env.SESSION_SECRET ?? "").trim();
  if (secret.length < 32) {
    throw new Error(
      "SESSION_SECRET must be configured with at least 32 characters.",
    );
  }
  return secret;
}

export function getAdminSessionOptions(options?: {
  password?: string;
  nodeEnv?: string;
}): SessionOptions {
  const password = resolveSessionSecret(options?.password);
  const env = options?.nodeEnv ?? process.env.NODE_ENV;
  return {
    cookieName: ADMIN_SESSION_COOKIE_NAME,
    password,
    ttl: ADMIN_SESSION_TTL_SECONDS,
    cookieOptions: {
      httpOnly: true,
      secure: env === "production",
      sameSite: "lax",
      path: "/",
    },
  };
}

export function extractValidAdminSession(
  session: Readonly<AdminSessionData>,
  now = Date.now(),
): ValidAdminSession | null {
  if (
    session.authenticated !== true ||
    typeof session.adminId !== "string" ||
    session.adminId.length === 0 ||
    typeof session.email !== "string" ||
    session.email.length === 0 ||
    typeof session.issuedAt !== "number" ||
    typeof session.expiresAt !== "number"
  ) {
    return null;
  }

  if (session.expiresAt <= now) {
    return null;
  }

  return {
    adminId: session.adminId,
    email: session.email,
    issuedAt: session.issuedAt,
    expiresAt: session.expiresAt,
  };
}

export function extractValidPendingMfa(
  session: Readonly<AdminSessionData>,
  now = Date.now(),
): PendingMfaState | null {
  const pending = session.pendingMfa;
  if (
    !pending ||
    typeof pending.adminId !== "string" ||
    pending.adminId.length === 0 ||
    typeof pending.email !== "string" ||
    pending.email.length === 0 ||
    typeof pending.expiresAt !== "number" ||
    pending.expiresAt <= now
  ) {
    return null;
  }
  return pending;
}

export function isAdminSessionAuthenticated(
  session: Readonly<AdminSessionData>,
  now = Date.now(),
): boolean {
  return extractValidAdminSession(session, now) !== null;
}

export async function getAdminSession(): Promise<
  IronSession<AdminSessionData>
> {
  const cookieStore = await cookies();
  return getIronSession<AdminSessionData>(
    cookieStore,
    getAdminSessionOptions(),
  );
}

export async function getProxyAdminSession(
  request: NextRequest,
  response: NextResponse,
): Promise<IronSession<AdminSessionData>> {
  return getIronSession<AdminSessionData>(
    nextProxyCookies(request, response),
    getAdminSessionOptions(),
  );
}
