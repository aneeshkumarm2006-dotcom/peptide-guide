"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getRequestClientIp } from "@/lib/admin/auth";
import { connectToDatabase } from "@/lib/db";
import { sendEmail, syncSubscriberToAudience } from "@/lib/email";
import { renderNewsletterConfirmationEmail } from "@/lib/email/templates";
import { consumeFormRateLimit } from "@/lib/forms/rate-limit";
import { verifyTurnstileToken } from "@/lib/forms/turnstile";
import { SubscriberModel } from "@/lib/models/operations";
import {
  MPG_NL_COOKIE_NAME,
  MPG_NL_SUBSCRIBED_MAX_AGE_SECONDS,
} from "@/lib/newsletter/cookie";
import {
  generateConfirmToken,
  generateUnsubscribeToken,
  isConfirmTokenExpired,
  signUnsubscribeToken,
  verifySignedUnsubscribeToken,
} from "@/lib/newsletter/tokens";
import {
  confirmTokenSchema,
  newsletterSubscribeSchema,
  signedUnsubscribeTokenSchema,
  type NewsletterPlacement,
} from "@/lib/schemas/forms";
import { absoluteUrl, getSiteUrl } from "@/lib/site";

async function setSubscribedCookie(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.set(MPG_NL_COOKIE_NAME, "subscribed", {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: MPG_NL_SUBSCRIBED_MAX_AGE_SECONDS,
      secure: getSiteUrl().startsWith("https://"),
    });
  } catch {
    // Client-side cookie write acts as fallback if cookies() is unavailable.
  }
}

export interface SubscribeNewsletterPayload {
  email: string;
  sourcePage?: string;
  placement?: NewsletterPlacement;
  website?: string;
  turnstileToken?: string;
}

export type SubscribeNewsletterResult =
  | {
      ok: true;
      message: string;
      alreadyConfirmed?: boolean;
    }
  | {
      ok: false;
      error: string;
      rateLimited?: boolean;
      retryAfterSeconds?: number;
    };

export async function subscribeNewsletterAction(
  payload: SubscribeNewsletterPayload,
): Promise<SubscribeNewsletterResult> {
  const parsed = newsletterSubscribeSchema.safeParse(payload);
  if (!parsed.success) {
    const emailError = parsed.error.issues.find(
      (issue) => issue.path[0] === "email",
    )?.message;
    return {
      ok: false,
      error: emailError ?? "Enter a valid email address to continue.",
    };
  }

  const data = parsed.data;

  // Honeypot trap: silently accept without writing to MongoDB or sending email.
  if (data.website.trim().length > 0) {
    return {
      ok: true,
      message:
        "Check your inbox for a confirmation link. The link expires in 48 hours.",
    };
  }

  const ip = await getRequestClientIp();
  const rateDecision = await consumeFormRateLimit({
    scope: "newsletter",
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
      error: `Too many requests from this connection. Wait about ${waitMinutes} ${waitMinutes === 1 ? "minute" : "minutes"} before trying again.`,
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
  const existing = await SubscriberModel.findOne({ email: data.email });

  if (existing && existing.status === "confirmed") {
    await setSubscribedCookie();
    return {
      ok: true,
      alreadyConfirmed: true,
      message:
        "Check your inbox. If this address is already confirmed, no further action is needed.",
    };
  }

  const now = new Date();
  const { token: confirmToken, expiresAt: confirmTokenExpiresAt } =
    generateConfirmToken(now);
  const unsubscribeToken =
    existing?.unsubscribeToken && existing.unsubscribeToken.length >= 16
      ? existing.unsubscribeToken
      : generateUnsubscribeToken();

  if (existing) {
    existing.status = "pending";
    existing.confirmToken = confirmToken;
    existing.confirmTokenExpiresAt = confirmTokenExpiresAt;
    existing.unsubscribeToken = unsubscribeToken;
    existing.unsubscribedAt = null;
    if (data.sourcePage) {
      existing.sourcePage = data.sourcePage;
    }
    await existing.save();
  } else {
    await SubscriberModel.create({
      email: data.email,
      status: "pending",
      confirmToken,
      confirmTokenExpiresAt,
      unsubscribeToken,
      sourcePage: data.sourcePage ?? "/",
      confirmedAt: null,
      unsubscribedAt: null,
    });
  }

  const signedUnsubscribe = signUnsubscribeToken(unsubscribeToken);
  const confirmUrl = absoluteUrl(
    `/newsletter/confirm?token=${encodeURIComponent(confirmToken)}`,
  );
  const unsubscribeUrl = absoluteUrl(
    `/newsletter/confirm/unsubscribe?token=${encodeURIComponent(signedUnsubscribe)}`,
  );
  const privacyUrl = absoluteUrl("/privacy");
  const rendered = renderNewsletterConfirmationEmail({
    confirmUrl,
    unsubscribeUrl,
    privacyUrl,
    siteUrl: getSiteUrl(),
  });

  const emailResult = await sendEmail({
    to: data.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
    },
  });

  if (!emailResult.ok) {
    return {
      ok: false,
      error:
        "Could not send the confirmation email right now. Please try again shortly.",
    };
  }

  await setSubscribedCookie();
  revalidatePath("/admin");
  revalidatePath("/admin/subscribers");

  return {
    ok: true,
    message:
      "Check your inbox for a confirmation link. The link works once and expires in 48 hours.",
  };
}

export type ConfirmNewsletterResult =
  | { ok: true; state: "confirmed" }
  | { ok: false; state: "expired" };

export async function confirmNewsletterAction(
  rawToken: string,
): Promise<ConfirmNewsletterResult> {
  const parsed = confirmTokenSchema.safeParse(rawToken);
  if (!parsed.success) {
    return { ok: false, state: "expired" };
  }

  const token = parsed.data;
  await connectToDatabase();

  const existing = await SubscriberModel.findOne({ confirmToken: token })
    .select({ _id: 1, email: 1, confirmTokenExpiresAt: 1 })
    .lean();

  if (!existing) {
    return { ok: false, state: "expired" };
  }

  const now = new Date();
  if (isConfirmTokenExpired(existing.confirmTokenExpiresAt, now)) {
    await SubscriberModel.updateOne(
      { _id: existing._id, confirmToken: token },
      { $set: { confirmToken: null, confirmTokenExpiresAt: null } },
    );
    return { ok: false, state: "expired" };
  }

  // Atomic single-use consumption: only succeeds if token has not already been consumed.
  const updated = await SubscriberModel.findOneAndUpdate(
    { _id: existing._id, confirmToken: token },
    {
      $set: {
        status: "confirmed",
        confirmedAt: now,
        unsubscribedAt: null,
        confirmToken: null,
        confirmTokenExpiresAt: null,
      },
    },
    { returnDocument: "after" },
  ).lean();

  if (!updated) {
    return { ok: false, state: "expired" };
  }

  await syncSubscriberToAudience({
    email: updated.email,
    unsubscribed: false,
  });

  await setSubscribedCookie();
  revalidatePath("/admin");
  revalidatePath("/admin/subscribers");

  return { ok: true, state: "confirmed" };
}

export type InspectUnsubscribeResult =
  | { state: "confirm" }
  | { state: "unsubscribed" }
  | { state: "invalid" };

export async function inspectUnsubscribeTokenAction(
  rawSignedToken: string,
): Promise<InspectUnsubscribeResult> {
  const parsed = signedUnsubscribeTokenSchema.safeParse(rawSignedToken);
  if (!parsed.success) {
    return { state: "invalid" };
  }

  const verified = verifySignedUnsubscribeToken(parsed.data);
  if (!verified.valid) {
    return { state: "invalid" };
  }

  await connectToDatabase();
  const subscriber = await SubscriberModel.findOne({
    unsubscribeToken: verified.unsubscribeToken,
  })
    .select({ status: 1 })
    .lean();

  if (!subscriber) {
    return { state: "invalid" };
  }

  if (subscriber.status === "unsubscribed") {
    return { state: "unsubscribed" };
  }

  return { state: "confirm" };
}

export type UnsubscribeNewsletterResult =
  | { ok: true; state: "unsubscribed" }
  | { ok: false; state: "invalid" };

export async function unsubscribeNewsletterAction(
  rawSignedToken: string,
): Promise<UnsubscribeNewsletterResult> {
  const parsed = signedUnsubscribeTokenSchema.safeParse(rawSignedToken);
  if (!parsed.success) {
    return { ok: false, state: "invalid" };
  }

  const verified = verifySignedUnsubscribeToken(parsed.data);
  if (!verified.valid) {
    return { ok: false, state: "invalid" };
  }

  await connectToDatabase();
  const now = new Date();
  const updated = await SubscriberModel.findOneAndUpdate(
    { unsubscribeToken: verified.unsubscribeToken },
    {
      $set: {
        status: "unsubscribed",
        unsubscribedAt: now,
        confirmToken: null,
        confirmTokenExpiresAt: null,
      },
    },
    { returnDocument: "after" },
  ).lean();

  if (!updated) {
    return { ok: false, state: "invalid" };
  }

  await syncSubscriberToAudience({
    email: updated.email,
    unsubscribed: true,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/subscribers");

  return { ok: true, state: "unsubscribed" };
}
