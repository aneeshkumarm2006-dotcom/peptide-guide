import { generate, generateSecret, generateURI, verify } from "otplib";
import { SITE_NAME } from "@/lib/site";

export const TOTP_ISSUER = SITE_NAME;
export const TOTP_DIGITS = 6;
export const TOTP_PERIOD_SECONDS = 30;
/** Allow ±1 time step (30 seconds) to handle minor device clock skew. */
export const TOTP_EPOCH_TOLERANCE_SECONDS = 30;

const SIX_DIGIT_CODE_REGEX = /^\d{6}$/;

export function generateTotpSecret(): string {
  return generateSecret({ length: 20 });
}

export function buildTotpUri(email: string, secret: string): string {
  return generateURI({
    issuer: TOTP_ISSUER,
    label: email,
    secret,
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD_SECONDS,
  });
}

export function normalizeTotpCode(input: string): string {
  return input.replace(/[\s-]+/g, "");
}

export async function generateTotpCode(
  secret: string,
  epoch?: number,
): Promise<string> {
  return generate({
    secret,
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD_SECONDS,
    ...(epoch !== undefined ? { epoch } : {}),
  });
}

export async function verifyTotpCode(
  secret: string,
  rawCode: string,
  options?: { epoch?: number; toleranceSeconds?: number },
): Promise<boolean> {
  const token = normalizeTotpCode(rawCode);
  if (!SIX_DIGIT_CODE_REGEX.test(token)) {
    return false;
  }

  try {
    const result = await verify({
      secret,
      token,
      digits: TOTP_DIGITS,
      period: TOTP_PERIOD_SECONDS,
      epochTolerance:
        options?.toleranceSeconds ?? TOTP_EPOCH_TOLERANCE_SECONDS,
      ...(options?.epoch !== undefined ? { epoch: options.epoch } : {}),
    });
    return result.valid;
  } catch {
    return false;
  }
}
