import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { AdminModel } from "@/lib/models/operations";
import {
  verifyAdminPassword,
  verifyDummyPassword,
} from "@/lib/admin/password";
import {
  checkAdminLoginRateLimit,
  clearEmailLoginFailures,
  normalizeClientIp,
  normalizeLoginEmail,
  recordAdminLoginFailure,
} from "@/lib/admin/rate-limit";
import {
  ADMIN_SESSION_TTL_SECONDS,
  extractValidAdminSession,
  getAdminSession,
  type ValidAdminSession,
} from "@/lib/admin/session";
import { verifyTotpCode } from "@/lib/admin/totp";

/** Single generic authentication error to prevent user enumeration. */
export const GENERIC_LOGIN_ERROR =
  "Invalid credentials. Check your email and your password or authenticator code.";

export const RATE_LIMIT_LOGIN_ERROR =
  "Too many failed sign-in attempts. Wait before trying again.";

export class AdminUnauthorizedError extends Error {
  readonly status = 401;

  constructor(message = "Admin authentication required.") {
    super(message);
    this.name = "AdminUnauthorizedError";
  }
}

export type AuthenticatedAdmin = ValidAdminSession;

const credentialsInputSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(256),
});

const codeInputSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  code: z.string().trim().min(1).max(32),
});

export function sanitizeAdminNextPath(rawPath: string | null | undefined): string {
  if (!rawPath) {
    return "/admin";
  }
  const trimmed = rawPath.trim();
  if (
    !trimmed.startsWith("/admin") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed === "/admin/login" ||
    trimmed.startsWith("/admin/login?") ||
    trimmed.startsWith("/admin/login/")
  ) {
    return "/admin";
  }
  return trimmed;
}

export async function getRequestClientIp(): Promise<string> {
  const headerStore = await headers();
  const raw =
    headerStore.get("x-forwarded-for") ??
    headerStore.get("x-real-ip") ??
    headerStore.get("cf-connecting-ip");
  return normalizeClientIp(raw);
}

/**
 * Validates the signed iron-session cookie AND confirms the admin account
 * still exists in MongoDB. Returns null if missing, expired, or invalid.
 */
export async function getAuthenticatedAdmin(): Promise<AuthenticatedAdmin | null> {
  const session = await getAdminSession();
  const valid = extractValidAdminSession(session);
  if (!valid) {
    return null;
  }

  if (!Types.ObjectId.isValid(valid.adminId)) {
    return null;
  }

  await connectToDatabase();
  const admin = await AdminModel.findOne({
    _id: valid.adminId,
    email: valid.email,
  })
    .select({ _id: 1, email: 1 })
    .lean();

  if (!admin) {
    return null;
  }

  return valid;
}

/**
 * Guard called by every admin Server Action and `/api/admin/*` route handler
 * (defense in depth alongside `proxy.ts`). Throws `AdminUnauthorizedError`
 * when no valid authenticated admin session is present.
 */
export async function requireAdmin(): Promise<AuthenticatedAdmin> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    throw new AdminUnauthorizedError();
  }
  return admin;
}

/**
 * Guard for protected admin Server Components and layouts. Redirects to
 * `/admin/login` when the session is absent, expired, or revoked.
 */
export async function requireAdminPage(): Promise<AuthenticatedAdmin> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }
  return admin;
}

export type LoginResult = { ok: true } | { ok: false; error: string };

/** Signs the admin in: one factor (password or authenticator code) is enough. */
async function startAdminSession(admin: {
  _id: Types.ObjectId;
  email: string;
}): Promise<void> {
  const now = Date.now();
  const session = await getAdminSession();
  session.authenticated = true;
  session.adminId = admin._id.toHexString();
  session.email = admin.email;
  session.issuedAt = now;
  session.expiresAt = now + ADMIN_SESSION_TTL_SECONDS * 1000;
  session.pendingMfa = undefined;
  await session.save();

  await Promise.all([
    AdminModel.updateOne(
      { _id: admin._id },
      { $set: { lastLoginAt: new Date(now) } },
    ),
    clearEmailLoginFailures(admin.email),
  ]);
}

export async function verifyAdminPasswordLogin(input: {
  email: string;
  password: string;
  ip: string;
}): Promise<LoginResult> {
  const normalizedEmail = normalizeLoginEmail(input.email);
  const parsed = credentialsInputSchema.safeParse({
    email: normalizedEmail,
    password: input.password,
  });

  const rateLimit = await checkAdminLoginRateLimit({
    ip: input.ip,
    email: normalizedEmail || "invalid",
  });

  if (!rateLimit.allowed) {
    return { ok: false, error: RATE_LIMIT_LOGIN_ERROR };
  }

  if (!parsed.success) {
    await verifyDummyPassword(input.password);
    await recordAdminLoginFailure({
      ip: input.ip,
      email: normalizedEmail || "invalid",
    });
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  await connectToDatabase();
  const admin = await AdminModel.findOne({ email: parsed.data.email })
    .select({ _id: 1, email: 1, passwordHash: 1 })
    .lean();

  let passwordValid = false;
  if (admin) {
    passwordValid = await verifyAdminPassword(
      admin.passwordHash,
      parsed.data.password,
    );
  } else {
    await verifyDummyPassword(parsed.data.password);
  }

  if (!admin || !passwordValid) {
    await recordAdminLoginFailure({
      ip: input.ip,
      email: parsed.data.email,
    });
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  await startAdminSession(admin);
  return { ok: true };
}

export async function verifyAdminCodeLogin(input: {
  email: string;
  code: string;
  ip: string;
}): Promise<LoginResult> {
  const normalizedEmail = normalizeLoginEmail(input.email);
  const parsed = codeInputSchema.safeParse({
    email: normalizedEmail,
    code: input.code,
  });

  // Rate limit is the only brake on guessing a 6-digit code: never skip it.
  const rateLimit = await checkAdminLoginRateLimit({
    ip: input.ip,
    email: normalizedEmail || "invalid",
  });

  if (!rateLimit.allowed) {
    return { ok: false, error: RATE_LIMIT_LOGIN_ERROR };
  }

  if (!parsed.success) {
    await recordAdminLoginFailure({
      ip: input.ip,
      email: normalizedEmail || "invalid",
    });
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  await connectToDatabase();
  const admin = await AdminModel.findOne({ email: parsed.data.email })
    .select({ _id: 1, email: 1, totpSecret: 1 })
    .lean();

  const codeValid = admin
    ? await verifyTotpCode(admin.totpSecret, parsed.data.code)
    : false;

  if (!admin || !codeValid) {
    await recordAdminLoginFailure({
      ip: input.ip,
      email: parsed.data.email,
    });
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  await startAdminSession(admin);
  return { ok: true };
}
