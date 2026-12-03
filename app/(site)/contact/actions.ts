"use server";

import { revalidatePath } from "next/cache";
import { getRequestClientIp } from "@/lib/admin/auth";
import { connectToDatabase } from "@/lib/db";
import { resolveContactRecipient, sendEmail } from "@/lib/email";
import { renderContactNotificationEmail } from "@/lib/email/templates";
import { consumeFormRateLimit, hashClientIp } from "@/lib/forms/rate-limit";
import { verifyTurnstileToken } from "@/lib/forms/turnstile";
import { MessageModel } from "@/lib/models/operations";
import { contactSubmissionSchema } from "@/lib/schemas/forms";
import { absoluteUrl, getSiteUrl } from "@/lib/site";

export interface ContactActionFieldErrors {
  email?: string;
  body?: string;
  name?: string;
  subject?: string;
  pageUrl?: string;
}

export type SubmitContactResult =
  | {
      ok: true;
      message: string;
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: ContactActionFieldErrors;
      rateLimited?: boolean;
      retryAfterSeconds?: number;
    };

export interface SubmitContactPayload {
  kind: string;
  name?: string;
  email: string;
  pageUrl?: string;
  subject?: string;
  body: string;
  website?: string;
  turnstileToken?: string;
}

export async function submitContactFormAction(
  payload: SubmitContactPayload,
): Promise<SubmitContactResult> {
  const parsed = contactSubmissionSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors: ContactActionFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (
        (key === "email" ||
          key === "body" ||
          key === "name" ||
          key === "subject" ||
          key === "pageUrl") &&
        !fieldErrors[key]
      ) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error: "Check the highlighted fields and try again.",
      fieldErrors,
    };
  }

  const data = parsed.data;

  // Honeypot trap: silently accept without writing to MongoDB or sending mail.
  if (data.website.trim().length > 0) {
    return {
      ok: true,
      message:
        data.kind === "error-report"
          ? "Thank you. Your error report has been received by the editorial team."
          : "Thank you. Your message has been sent to the editorial team.",
    };
  }

  const ip = await getRequestClientIp();
  const rateDecision = await consumeFormRateLimit({
    scope: "contact",
    ip,
  });

  if (!rateDecision.allowed) {
    const waitMinutes = Math.max(
      1,
      Math.ceil(rateDecision.retryAfterSeconds / 60),
    );
    return {
      ok: false,
      rateLimited: true,
      retryAfterSeconds: rateDecision.retryAfterSeconds,
      error: `Too many submissions from this connection (limit is ${rateDecision.limit} per hour). Wait about ${waitMinutes} ${waitMinutes === 1 ? "minute" : "minutes"} before trying again.`,
    };
  }

  const turnstile = await verifyTurnstileToken({
    token: data.turnstileToken,
    remoteIp: ip,
  });

  if (!turnstile.ok) {
    return {
      ok: false,
      error:
        turnstile.error ??
        "Verification check failed. Please retry and submit again.",
    };
  }

  await connectToDatabase();
  const created = await MessageModel.create({
    kind: data.kind,
    name: data.name,
    email: data.email,
    pageUrl: data.pageUrl,
    subject: data.subject,
    body: data.body,
    status: "new",
    ipHash: hashClientIp(ip),
  });

  const recipient = resolveContactRecipient();
  if (recipient) {
    const messageId = created._id.toHexString();
    const rendered = renderContactNotificationEmail({
      messageId,
      kind: data.kind,
      name: data.name,
      email: data.email,
      pageUrl: data.pageUrl,
      subject: data.subject,
      body: data.body,
      receivedAt: created.createdAt,
      adminUrl: absoluteUrl(`/admin/messages/${messageId}`),
      siteUrl: getSiteUrl(),
    });

    const mailResult = await sendEmail({
      to: recipient,
      replyTo: data.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    if (!mailResult.ok) {
      console.warn(
        `[contact] Saved message ${messageId}, but notification email failed: ${mailResult.error ?? "unknown error"}`,
      );
    }
  } else {
    console.warn(
      "[contact] Saved message to MongoDB, but CONTACT_TO_EMAIL is blank so no notification email was sent.",
    );
  }

  revalidatePath("/admin");
  revalidatePath("/admin/messages");

  return {
    ok: true,
    message:
      data.kind === "error-report"
        ? "Thank you. Your error report has been logged for editorial review."
        : "Thank you. Your message has been sent to the editorial team.",
  };
}
