import { createHash } from "node:crypto";
import { connectToDatabase } from "@/lib/db";
import { RateLimitModel } from "@/lib/models/operations";

export const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const ADMIN_LOGIN_MAX_FAILURES_PER_EMAIL = 5;
export const ADMIN_LOGIN_MAX_FAILURES_PER_IP = 15;

export interface LoginRateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
  emailCount: number;
  ipCount: number;
}

export interface RateLimitWindowRecord {
  count: number;
  expiresAt: Date;
}

function hashIdentifier(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function normalizeClientIp(rawIp: string | null | undefined): string {
  if (!rawIp) {
    return "unknown";
  }
  const first = rawIp.split(",")[0]?.trim().toLowerCase() ?? "";
  return first.length > 0 ? first : "unknown";
}

export function normalizeLoginEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function buildIpRateLimitKey(ip: string): string {
  return `admin-login:ip:${hashIdentifier(normalizeClientIp(ip))}`;
}

export function buildEmailRateLimitKey(email: string): string {
  return `admin-login:email:${hashIdentifier(normalizeLoginEmail(email))}`;
}

/**
 * Pure evaluator so rate-limit window semantics can be tested deterministically.
 * Explicitly checks `expiresAt > now` because MongoDB's TTL reaper runs roughly
 * once a minute and expired docs may briefly linger in the collection.
 */
export function evaluateLoginRateLimit(input: {
  emailRecord: RateLimitWindowRecord | null;
  ipRecord: RateLimitWindowRecord | null;
  now?: Date;
  maxPerEmail?: number;
  maxPerIp?: number;
}): LoginRateLimitStatus {
  const nowMs = (input.now ?? new Date()).getTime();
  const maxPerEmail = input.maxPerEmail ?? ADMIN_LOGIN_MAX_FAILURES_PER_EMAIL;
  const maxPerIp = input.maxPerIp ?? ADMIN_LOGIN_MAX_FAILURES_PER_IP;

  const emailActive =
    input.emailRecord && input.emailRecord.expiresAt.getTime() > nowMs
      ? input.emailRecord
      : null;
  const ipActive =
    input.ipRecord && input.ipRecord.expiresAt.getTime() > nowMs
      ? input.ipRecord
      : null;

  const emailCount = emailActive?.count ?? 0;
  const ipCount = ipActive?.count ?? 0;

  const blockedByEmail = emailCount >= maxPerEmail;
  const blockedByIp = ipCount >= maxPerIp;

  if (!blockedByEmail && !blockedByIp) {
    return {
      allowed: true,
      retryAfterSeconds: 0,
      emailCount,
      ipCount,
    };
  }

  let latestBlockedExpiryMs = nowMs;
  if (blockedByEmail && emailActive) {
    latestBlockedExpiryMs = Math.max(
      latestBlockedExpiryMs,
      emailActive.expiresAt.getTime(),
    );
  }
  if (blockedByIp && ipActive) {
    latestBlockedExpiryMs = Math.max(
      latestBlockedExpiryMs,
      ipActive.expiresAt.getTime(),
    );
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((latestBlockedExpiryMs - nowMs) / 1000),
  );

  return {
    allowed: false,
    retryAfterSeconds,
    emailCount,
    ipCount,
  };
}

async function incrementRateLimitKey(
  key: string,
  windowMs: number,
  now: Date,
): Promise<void> {
  const nextExpiry = new Date(now.getTime() + windowMs);

  const runAtomicUpsert = () =>
    RateLimitModel.updateOne(
      { key },
      [
        {
          $set: {
            count: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$expiresAt", null] },
                    { $gt: ["$expiresAt", now] },
                  ],
                },
                { $add: [{ $ifNull: ["$count", 0] }, 1] },
                1,
              ],
            },
            expiresAt: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$expiresAt", null] },
                    { $gt: ["$expiresAt", now] },
                  ],
                },
                "$expiresAt",
                nextExpiry,
              ],
            },
            updatedAt: now,
            createdAt: { $ifNull: ["$createdAt", now] },
          },
        },
      ],
      { upsert: true, updatePipeline: true },
    );

  try {
    await runAtomicUpsert();
  } catch (error: unknown) {
    // Handle rare concurrent first-insert E11000 race with one retry.
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined;
    if (code === 11000) {
      await runAtomicUpsert();
      return;
    }
    throw error;
  }
}

export async function checkAdminLoginRateLimit(params: {
  ip: string;
  email: string;
  now?: Date;
}): Promise<LoginRateLimitStatus> {
  await connectToDatabase();
  const now = params.now ?? new Date();
  const ipKey = buildIpRateLimitKey(params.ip);
  const emailKey = buildEmailRateLimitKey(params.email);

  const [ipDoc, emailDoc] = await Promise.all([
    RateLimitModel.findOne({ key: ipKey }).select({ count: 1, expiresAt: 1 }).lean(),
    RateLimitModel.findOne({ key: emailKey })
      .select({ count: 1, expiresAt: 1 })
      .lean(),
  ]);

  return evaluateLoginRateLimit({
    ipRecord: ipDoc ? { count: ipDoc.count, expiresAt: ipDoc.expiresAt } : null,
    emailRecord: emailDoc
      ? { count: emailDoc.count, expiresAt: emailDoc.expiresAt }
      : null,
    now,
  });
}

export async function recordAdminLoginFailure(params: {
  ip: string;
  email: string;
  windowMs?: number;
  now?: Date;
}): Promise<void> {
  await connectToDatabase();
  const now = params.now ?? new Date();
  const windowMs = params.windowMs ?? ADMIN_LOGIN_WINDOW_MS;
  const ipKey = buildIpRateLimitKey(params.ip);
  const emailKey = buildEmailRateLimitKey(params.email);

  await Promise.all([
    incrementRateLimitKey(ipKey, windowMs, now),
    incrementRateLimitKey(emailKey, windowMs, now),
  ]);
}

export async function clearEmailLoginFailures(email: string): Promise<void> {
  await connectToDatabase();
  await RateLimitModel.deleteOne({ key: buildEmailRateLimitKey(email) });
}
