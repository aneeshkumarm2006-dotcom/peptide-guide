import { z } from "zod";

export const MIN_ADMIN_PASSWORD_LENGTH = 12;

const LOCALHOST_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export const adminEmailInputSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const adminPasswordInputSchema = z
  .string()
  .min(
    MIN_ADMIN_PASSWORD_LENGTH,
    `Password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters`,
  )
  .max(256, "Password must be at most 256 characters");

/**
 * Checks that a MongoDB connection URI uses standard `mongodb://` (never
 * `mongodb+srv://`) and that every host in the seed list is loopback/localhost.
 */
export function isLocalhostMongoUri(uri: string | undefined): boolean {
  if (!uri) {
    return false;
  }
  const trimmed = uri.trim();
  if (!trimmed.startsWith("mongodb://")) {
    return false;
  }

  const withoutScheme = trimmed.slice("mongodb://".length);
  const authorityPart = withoutScheme.split(/[/?]/, 1)[0] ?? "";
  if (!authorityPart) {
    return false;
  }

  const atIndex = authorityPart.lastIndexOf("@");
  const hostsSegment =
    atIndex >= 0 ? authorityPart.slice(atIndex + 1) : authorityPart;
  if (!hostsSegment) {
    return false;
  }

  const hostEntries = hostsSegment.split(",").map((entry) => entry.trim());
  if (hostEntries.length === 0) {
    return false;
  }

  for (const entry of hostEntries) {
    if (!entry) {
      return false;
    }

    let hostname: string;
    if (entry.startsWith("[")) {
      const closeBracket = entry.indexOf("]");
      if (closeBracket === -1) {
        return false;
      }
      hostname = entry.slice(0, closeBracket + 1).toLowerCase();
    } else {
      hostname = (entry.split(":", 1)[0] ?? "").toLowerCase();
    }

    if (!LOCALHOST_HOSTS.has(hostname)) {
      return false;
    }
  }

  return true;
}

export function assertSafeForDevFixture(params: {
  nodeEnv: string | undefined;
  mongoUri: string | undefined;
}): void {
  if ((params.nodeEnv ?? "").toLowerCase() === "production") {
    throw new Error(
      "Refusing to run --dev-fixture when NODE_ENV=production.",
    );
  }

  if (!isLocalhostMongoUri(params.mongoUri)) {
    throw new Error(
      "Refusing to run --dev-fixture unless MONGODB_URI points exclusively to localhost (127.0.0.1, ::1, or localhost).",
    );
  }
}
