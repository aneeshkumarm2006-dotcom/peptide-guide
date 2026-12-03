import { createHash } from "node:crypto";
import { connectToDatabase } from "@/lib/db";
import { normalizeClientIp } from "@/lib/admin/rate-limit";
import { RateLimitModel } from "@/lib/models/operations";

/** Public form rate limit: 5 submissions per IP per hour (techstack §9). */
export const FORM_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
export const FORM_RATE_LIMIT_MAX_SUBMISSIONS = 5;

export type FormRateLimitScope = "contact" | "newsletter";

export interface FormRateLimitRecord {
  count: number;
  expiresAt: Date;
}

export interface FormRateLimitDecision {
  allowed: boolean;
  count: number;
  remaining: number;
  limit: number;
  retryAfterSeconds: number;
}

export function hashClientIp(rawIp: string | null | undefined): string {
  const normalized = normalizeClientIp(rawIp);
  return createHash("sha256").update(normalized).digest("hex");
}

export function buildFormRateLimitKey(
  scope: FormRateLimitScope,
  rawIp: string | null | undefined,
): string {
  return `form:${scope}:ip:${hashClientIp(rawIp)}`;
}

/**
 * Pure evaluator for public form rate limiting. Checks `expiresAt > now`
 * explicitly because MongoDB's TTL reaper runs roughly once a minute.
 */
export function evaluateFormRateLimit(input: {
  record: FormRateLimitRecord | null;
  now?: Date;
  maxSubmissions?: number;
}): FormRateLimitDecision {
  const nowMs = (input.now ?? new Date()).getTime();
  const limit = input.maxSubmissions ?? FORM_RATE_LIMIT_MAX_SUBMISSIONS;

  const active =
    input.record && input.record.expiresAt.getTime() > nowMs
      ? input.record
      : null;

  const count = active?.count ?? 0;
  if (count >= limit && active) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((active.expiresAt.getTime() - nowMs) / 1000),
    );
    return {
      allowed: false,
      count,
      remaining: 0,
      limit,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    count,
    remaining: Math.max(0, limit - count),
    limit,
    retryAfterSeconds: 0,
  };
}

/**
 * Pure post-increment evaluator: given the document returned after atomically
 * incrementing `count` for an incoming request, determines whether that request
 * fits inside the hourly quota (`count <= limit`).
 */
export function evaluateConsumedFormRateLimit(input: {
  count: number;
  expiresAt: Date;
  now?: Date;
  maxSubmissions?: number;
}): FormRateLimitDecision {
  const nowMs = (input.now ?? new Date()).getTime();
  const limit = input.maxSubmissions ?? FORM_RATE_LIMIT_MAX_SUBMISSIONS;

  if (input.count > limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((input.expiresAt.getTime() - nowMs) / 1000),
    );
    return {
      allowed: false,
      count: input.count,
      remaining: 0,
      limit,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    count: input.count,
    remaining: Math.max(0, limit - input.count),
    limit,
    retryAfterSeconds: 0,
  };
}

/**
 * Atomically consumes one slot in the MongoDB TTL `rateLimits` collection for
 * `(scope, ip)`. Concurrent requests cannot slip past the 5/hour cap.
 */
export async function consumeFormRateLimit(params: {
  scope: FormRateLimitScope;
  ip: string | null | undefined;
  now?: Date;
  windowMs?: number;
  maxSubmissions?: number;
}): Promise<FormRateLimitDecision> {
  await connectToDatabase();
  const now = params.now ?? new Date();
  const windowMs = params.windowMs ?? FORM_RATE_LIMIT_WINDOW_MS;
  const maxSubmissions =
    params.maxSubmissions ?? FORM_RATE_LIMIT_MAX_SUBMISSIONS;
  const key = buildFormRateLimitKey(params.scope, params.ip);
  const nextExpiry = new Date(now.getTime() + windowMs);

  const runAtomicIncrement = () =>
    RateLimitModel.findOneAndUpdate(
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
      {
        upsert: true,
        returnDocument: "after",
        updatePipeline: true,
      },
    )
      .select({ count: 1, expiresAt: 1 })
      .lean();

  let updated: { count: number; expiresAt: Date } | null;
  try {
    updated = await runAtomicIncrement();
  } catch (error: unknown) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined;
    if (code === 11000) {
      updated = await runAtomicIncrement();
    } else {
      throw error;
    }
  }

  if (!updated) {
    return {
      allowed: false,
      count: maxSubmissions + 1,
      remaining: 0,
      limit: maxSubmissions,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  return evaluateConsumedFormRateLimit({
    count: updated.count,
    expiresAt: updated.expiresAt,
    now,
    maxSubmissions,
  });
}
