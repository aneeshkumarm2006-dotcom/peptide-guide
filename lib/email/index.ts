import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Resend } from "resend";
import { getServerEnv } from "@/lib/env";
import { getSiteUrl, SITE_NAME } from "@/lib/site";

export const DEV_MAIL_DIR_NAME = ".dev-mail" as const;
export const DEV_CONTACT_STUB_RECIPIENT = "inbox@mypeptideguide.local" as const;

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export interface SendEmailResult {
  ok: boolean;
  mode: "resend" | "stub";
  id?: string;
  filePath?: string;
  error?: string;
}

export interface AudienceSyncResult {
  ok: boolean;
  mode: "resend" | "stub";
  synced: boolean;
  error?: string;
}

export interface EmailClientConfig {
  resendApiKey?: string;
  resendAudienceId?: string;
  contactToEmail?: string;
  siteUrl?: string;
  devMailDir?: string;
  now?: Date;
}

/**
 * Resolves the sender address from `SITE_URL` so no domain is ever hard-coded (D1).
 */
export function resolveEmailFromAddress(siteUrl?: string): string {
  const urlString = siteUrl ?? getSiteUrl();
  try {
    const parsed = new URL(urlString);
    const hostname = parsed.hostname.toLowerCase();
    const isLocalHost =
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname.endsWith(".local");
    if (!isLocalHost && hostname.includes(".")) {
      return `${SITE_NAME} <hello@${hostname}>`;
    }
  } catch {
    // Fall through to local stub address.
  }
  return `${SITE_NAME} <no-reply@mypeptideguide.local>`;
}

/**
 * Resolves the destination inbox for contact / error-report notifications.
 * In stub mode (no `RESEND_API_KEY`), uses a local stub address if `CONTACT_TO_EMAIL`
 * is blank so `.dev-mail` captures every contact notification during dev and tests.
 */
export function resolveContactRecipient(
  config: Pick<EmailClientConfig, "resendApiKey" | "contactToEmail"> = {},
): string | null {
  const env =
    config.resendApiKey !== undefined || config.contactToEmail !== undefined
      ? null
      : getServerEnv();
  const contactTo = config.contactToEmail ?? env?.CONTACT_TO_EMAIL;
  if (contactTo && contactTo.trim().length > 0) {
    return contactTo.trim();
  }
  const apiKey = config.resendApiKey ?? env?.RESEND_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    return DEV_CONTACT_STUB_RECIPIENT;
  }
  return null;
}

/** Formats a Windows-safe timestamp (`YYYYMMDDTHHMMSSmmmZ`, no colons) for `.dev-mail` filenames. */
export function formatDevMailTimestamp(now: Date = new Date()): string {
  return now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(".", "");
}

/** Sanitizes an email recipient string for safe cross-platform filenames. */
export function sanitizeDevMailRecipient(recipient: string): string {
  const cleaned = recipient
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._@-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120);
  return cleaned || "recipient";
}

export function buildDevMailFilename(to: string, now: Date = new Date()): string {
  return `${formatDevMailTimestamp(now)}-${sanitizeDevMailRecipient(to)}.json`;
}

let cachedResendKey: string | null = null;
let cachedResendClient: Resend | null = null;

function getResendClient(apiKey: string): Resend {
  if (!cachedResendClient || cachedResendKey !== apiKey) {
    cachedResendClient = new Resend(apiKey);
    cachedResendKey = apiKey;
  }
  return cachedResendClient;
}

/**
 * Single email-sending entry point for the whole app.
 * - When `RESEND_API_KEY` is blank: logs to the console and writes
 *   `.dev-mail/<timestamp>-<to>.json` with `subject`, `html`, and `text`.
 * - When `RESEND_API_KEY` is set: sends through the real Resend SDK.
 */
export async function sendEmail(
  input: SendEmailInput,
  config: EmailClientConfig = {},
): Promise<SendEmailResult> {
  const env =
    config.resendApiKey !== undefined ? null : getServerEnv();
  const apiKey = config.resendApiKey ?? env?.RESEND_API_KEY ?? "";
  const from = resolveEmailFromAddress(config.siteUrl ?? env?.SITE_URL);
  const now = config.now ?? new Date();

  if (!apiKey.trim()) {
    const devMailDir =
      config.devMailDir ?? path.join(process.cwd(), DEV_MAIL_DIR_NAME);
    const filename = buildDevMailFilename(input.to, now);
    const filePath = path.join(devMailDir, filename);
    const payload = {
      id: `stub-${now.getTime()}`,
      to: input.to,
      from,
      replyTo: input.replyTo ?? null,
      subject: input.subject,
      html: input.html,
      text: input.text,
      headers: input.headers ?? null,
      createdAt: now.toISOString(),
    };

    console.info(
      `[email:stub] To: ${input.to} | Subject: ${input.subject} | File: ${filePath}`,
    );

    try {
      await mkdir(devMailDir, { recursive: true });
      await writeFile(filePath, JSON.stringify(payload, null, 2), "utf8");
      return { ok: true, mode: "stub", id: payload.id, filePath };
    } catch (error: unknown) {
      console.warn(
        `[email:stub] Could not write ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { ok: true, mode: "stub", id: payload.id };
    }
  }

  try {
    const resend = getResendClient(apiKey);
    const response = await resend.emails.send({
      from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      replyTo: input.replyTo,
      headers: input.headers,
    });

    if (response.error) {
      console.error("[email:resend] Send failed:", response.error.message);
      return {
        ok: false,
        mode: "resend",
        error: response.error.message,
      };
    }

    return {
      ok: true,
      mode: "resend",
      id: response.data?.id,
    };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unknown Resend error";
    console.error("[email:resend] Send threw:", message);
    return {
      ok: false,
      mode: "resend",
      error: message,
    };
  }
}

/**
 * Syncs a subscriber's confirmed/unsubscribed state to the configured Resend
 * Audience. No-op that logs cleanly when `RESEND_API_KEY` or `RESEND_AUDIENCE_ID`
 * is blank.
 */
export async function syncSubscriberToAudience(
  params: {
    email: string;
    unsubscribed: boolean;
  },
  config: Pick<EmailClientConfig, "resendApiKey" | "resendAudienceId"> = {},
): Promise<AudienceSyncResult> {
  const env =
    config.resendApiKey !== undefined || config.resendAudienceId !== undefined
      ? null
      : getServerEnv();
  const apiKey = config.resendApiKey ?? env?.RESEND_API_KEY ?? "";
  const audienceId = config.resendAudienceId ?? env?.RESEND_AUDIENCE_ID ?? "";
  const normalizedEmail = params.email.trim().toLowerCase();

  if (!apiKey.trim() || !audienceId.trim()) {
    console.info(
      `[email:audience:stub] Skipping Resend Audience sync for ${normalizedEmail} (unsubscribed=${params.unsubscribed}) — RESEND_API_KEY or RESEND_AUDIENCE_ID not set.`,
    );
    return { ok: true, mode: "stub", synced: false };
  }

  try {
    const resend = getResendClient(apiKey);
    if (params.unsubscribed) {
      const updated = await resend.contacts.update({
        audienceId,
        email: normalizedEmail,
        unsubscribed: true,
      });
      if (updated.error) {
        // If contact did not exist in the audience yet, create it as unsubscribed.
        const created = await resend.contacts.create({
          audienceId,
          email: normalizedEmail,
          unsubscribed: true,
        });
        if (created.error) {
          console.error(
            "[email:audience:resend] Unsubscribe sync failed:",
            created.error.message,
          );
          return {
            ok: false,
            mode: "resend",
            synced: false,
            error: created.error.message,
          };
        }
      }
      return { ok: true, mode: "resend", synced: true };
    }

    const created = await resend.contacts.create({
      audienceId,
      email: normalizedEmail,
      unsubscribed: false,
    });
    if (created.error) {
      const updated = await resend.contacts.update({
        audienceId,
        email: normalizedEmail,
        unsubscribed: false,
      });
      if (updated.error) {
        console.error(
          "[email:audience:resend] Subscribe sync failed:",
          updated.error.message,
        );
        return {
          ok: false,
          mode: "resend",
          synced: false,
          error: updated.error.message,
        };
      }
    }
    return { ok: true, mode: "resend", synced: true };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unknown Resend Audience error";
    console.error("[email:audience:resend] Sync threw:", message);
    return { ok: false, mode: "resend", synced: false, error: message };
  }
}
