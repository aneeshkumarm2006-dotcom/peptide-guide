import type { MessageKind } from "@/lib/schemas/common";
import { SITE_NAME } from "@/lib/site";

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

/** Escapes HTML special characters so untrusted form values can never inject markup. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapV3EmailShell(params: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  footerHtml: string;
  siteUrl: string;
}): string {
  const safeSiteUrl = escapeHtml(params.siteUrl);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.heading)} — ${escapeHtml(SITE_NAME)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F3F7F8;color:#384853;font-family:'Hanken Grotesk',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F3F7F8;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;background-color:#FFFFFF;border:1px solid #D9E3E7;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #E7EEF1;background-color:#F9FBFC;">
              <a href="${safeSiteUrl}" style="text-decoration:none;color:#0C1A24;font-family:Georgia,'Iowan Old Style',serif;font-size:18px;font-weight:600;letter-spacing:-0.02em;">${escapeHtml(SITE_NAME)}</a>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 10px 0;font-family:'DM Mono',ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#0E5A7A;">${escapeHtml(params.eyebrow)}</p>
              <h1 style="margin:0 0 16px 0;font-family:Georgia,'Iowan Old Style',serif;font-size:26px;font-weight:400;line-height:1.2;letter-spacing:-0.02em;color:#0C1A24;">${escapeHtml(params.heading)}</h1>
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px;border-top:1px solid #E7EEF1;background-color:#F9FBFC;font-size:12.5px;line-height:1.55;color:#52626E;">
              ${params.footerHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface NewsletterConfirmationEmailParams {
  confirmUrl: string;
  unsubscribeUrl: string;
  privacyUrl: string;
  siteUrl: string;
}

export function renderNewsletterConfirmationEmail(
  params: NewsletterConfirmationEmailParams,
): RenderedEmailTemplate {
  const subject = `Confirm your ${SITE_NAME} monthly brief`;
  const safeConfirmUrl = escapeHtml(params.confirmUrl);
  const safeUnsubscribeUrl = escapeHtml(params.unsubscribeUrl);
  const safePrivacyUrl = escapeHtml(params.privacyUrl);

  const bodyHtml = `
    <p style="margin:0 0 14px 0;color:#384853;">
      You asked to receive the ${escapeHtml(SITE_NAME)} monthly brief: one clear email a month covering legal-status changes and new human research summaries.
    </p>
    <p style="margin:0 0 22px 0;color:#384853;">
      Confirm your address using the button below. This link works once and expires after 48 hours.
    </p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px 0;">
      <tr>
        <td style="border-radius:999px;background-color:#0E5A7A;">
          <a href="${safeConfirmUrl}" style="display:inline-block;padding:12px 24px;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;line-height:1.2;">Confirm subscription</a>
        </td>
      </tr>
    </table>
    <p style="margin:0 0 8px 0;font-size:13px;color:#52626E;">
      If the button does not open, paste this link into your browser:
    </p>
    <p style="margin:0 0 20px 0;padding:10px 12px;background-color:#F9FBFC;border:1px solid #E7EEF1;border-radius:10px;font-family:'DM Mono',ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;line-height:1.5;word-break:break-all;color:#0E5A7A;">
      <a href="${safeConfirmUrl}" style="color:#0E5A7A;text-decoration:underline;">${safeConfirmUrl}</a>
    </p>
    <p style="margin:0;font-size:13.5px;color:#52626E;">
      If you did not request this email, you can ignore it. Your address will not be added unless you confirm.
    </p>
  `;

  const footerHtml = `
    <p style="margin:0 0 8px 0;">
      ${escapeHtml(SITE_NAME)} · Operated by Davnoot. No ads, no sellers, no commissions.
    </p>
    <p style="margin:0;">
      <a href="${safePrivacyUrl}" style="color:#0E5A7A;text-decoration:underline;">Privacy policy</a>
      &nbsp;·&nbsp;
      <a href="${safeUnsubscribeUrl}" style="color:#0E5A7A;text-decoration:underline;">Unsubscribe</a>
    </p>
  `;

  const html = wrapV3EmailShell({
    eyebrow: "Monthly brief",
    heading: "Confirm your subscription",
    bodyHtml,
    footerHtml,
    siteUrl: params.siteUrl,
  });

  const text = [
    `${SITE_NAME} — Confirm your subscription`,
    "",
    `You asked to receive the ${SITE_NAME} monthly brief: one clear email a month covering legal-status changes and new human research summaries.`,
    "",
    "Confirm your address using this single-use link (expires in 48 hours):",
    params.confirmUrl,
    "",
    "If you did not request this email, you can ignore it. Your address will not be added unless you confirm.",
    "",
    "---",
    `${SITE_NAME} · Operated by Davnoot. No ads, no sellers, no commissions.`,
    `Privacy policy: ${params.privacyUrl}`,
    `Unsubscribe: ${params.unsubscribeUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export interface ContactNotificationEmailParams {
  messageId: string;
  kind: MessageKind;
  name?: string;
  email: string;
  pageUrl?: string;
  subject?: string;
  body: string;
  receivedAt: Date;
  adminUrl: string;
  siteUrl: string;
}

export function renderContactNotificationEmail(
  params: ContactNotificationEmailParams,
): RenderedEmailTemplate {
  const isErrorReport = params.kind === "error-report";
  const kindLabel = isErrorReport ? "Error report" : "General enquiry";
  const prefix = isErrorReport ? "[Error report]" : "[Contact]";
  const subjectDetail =
    params.subject?.trim() ||
    (isErrorReport && params.pageUrl ? params.pageUrl : "New submission");
  const subject = `${prefix} ${subjectDetail}`.slice(0, 180);

  const senderDisplay = params.name
    ? `${params.name} <${params.email}>`
    : params.email;
  const isoTimestamp = params.receivedAt.toISOString();

  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "Kind", value: kindLabel },
    { label: "From", value: senderDisplay },
  ];
  if (params.pageUrl) {
    rows.push({ label: "Page URL", value: params.pageUrl, mono: true });
  }
  if (params.subject) {
    rows.push({ label: "Subject", value: params.subject });
  }
  rows.push({ label: "Received", value: isoTimestamp, mono: true });

  const tableRowsHtml = rows
    .map(
      (row) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #E7EEF1;width:110px;font-family:'DM Mono',ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;text-transform:uppercase;letter-spacing:0.08em;color:#52626E;vertical-align:top;">${escapeHtml(row.label)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #E7EEF1;color:#0C1A24;font-size:14px;${row.mono ? "font-family:'DM Mono',ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12.5px;" : ""}word-break:break-word;">${escapeHtml(row.value)}</td>
      </tr>`,
    )
    .join("");

  const escapedBodyHtml = escapeHtml(params.body).replace(/\r?\n/g, "<br />");
  const safeAdminUrl = escapeHtml(params.adminUrl);

  const bodyHtml = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;border:1px solid #D9E3E7;border-radius:12px;border-collapse:separate;overflow:hidden;background-color:#F9FBFC;">
      ${tableRowsHtml}
    </table>
    <p style="margin:0 0 8px 0;font-family:'DM Mono',ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:#52626E;">Message</p>
    <div style="margin:0 0 22px 0;padding:16px;background-color:#FFFFFF;border:1px solid #D9E3E7;border-radius:12px;color:#0C1A24;font-size:14.5px;line-height:1.62;">
      ${escapedBodyHtml}
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="border-radius:999px;background-color:#1E2E39;">
          <a href="${safeAdminUrl}" style="display:inline-block;padding:10px 20px;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;line-height:1.2;">Open in admin</a>
        </td>
      </tr>
    </table>
  `;

  const footerHtml = `
    <p style="margin:0;">
      Stored in the ${escapeHtml(SITE_NAME)} messages collection (180-day TTL). Message ID: <span style="font-family:'DM Mono',ui-monospace,SFMono-Regular,Consolas,monospace;">${escapeHtml(params.messageId)}</span>.
    </p>
  `;

  const html = wrapV3EmailShell({
    eyebrow: isErrorReport ? "Error report" : "Site contact",
    heading: isErrorReport ? "New error report" : "New contact message",
    bodyHtml,
    footerHtml,
    siteUrl: params.siteUrl,
  });

  const textLines = [
    `${SITE_NAME} — ${kindLabel}`,
    "",
    `Kind: ${kindLabel}`,
    `From: ${senderDisplay}`,
    ...(params.pageUrl ? [`Page URL: ${params.pageUrl}`] : []),
    ...(params.subject ? [`Subject: ${params.subject}`] : []),
    `Received: ${isoTimestamp}`,
    "",
    "Message:",
    params.body,
    "",
    `Open in admin: ${params.adminUrl}`,
    `Message ID: ${params.messageId} (auto-deleted after 180 days)`,
  ];

  return { subject, html, text: textLines.join("\n") };
}
