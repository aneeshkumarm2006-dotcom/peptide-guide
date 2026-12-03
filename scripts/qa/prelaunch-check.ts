import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import mongoose from "mongoose";
import { REQUIRE_REVIEWER_TO_PUBLISH } from "@/lib/admin/config";
import { connectToDatabase, disconnectFromDatabase } from "@/lib/db";

/**
 * Pre-launch gate: `pnpm prelaunch:check`.
 *
 * Reads production values, prints PASS / WARN / FAIL per check, and exits 1 if
 * anything FAILS. It never prints a secret value or a connection string, and it
 * only reads from the database (counts), it never writes.
 *
 * Where the values come from:
 *  - default: this shell's environment only (no .env file is loaded, so a dev
 *    value can never hide a missing production one);
 *  - `--file=PATH`: exactly that file, nothing else.
 *
 * Steps and fixes are in `_ai_context/launch-runbook.md`.
 */

export type CheckStatus = "pass" | "warn" | "fail";

export interface CheckResult {
  id: string;
  title: string;
  status: CheckStatus;
  detail: string;
  fix?: string;
}

export type EnvMap = Record<string, string | undefined>;

export interface RequiredEnvVar {
  name: string;
  purpose: string;
}

export const REQUIRED_ENV: readonly RequiredEnvVar[] = [
  { name: "MONGODB_URI", purpose: "Atlas connection string" },
  { name: "SESSION_SECRET", purpose: "admin session encryption (32+ characters)" },
  { name: "REVALIDATE_SECRET", purpose: "cache revalidation token" },
  { name: "SITE_URL", purpose: "public site address" },
  { name: "RESEND_API_KEY", purpose: "sends email" },
  { name: "RESEND_AUDIENCE_ID", purpose: "newsletter list" },
  { name: "CONTACT_TO_EMAIL", purpose: "inbox for contact messages" },
  { name: "TURNSTILE_SECRET_KEY", purpose: "Turnstile server key" },
  { name: "NEXT_PUBLIC_TURNSTILE_SITE_KEY", purpose: "Turnstile widget key" },
  { name: "CLOUDINARY_CLOUD_NAME", purpose: "image uploads" },
  { name: "CLOUDINARY_API_KEY", purpose: "image uploads" },
  { name: "CLOUDINARY_API_SECRET", purpose: "image uploads" },
];

export const RECOMMENDED_ENV: readonly RequiredEnvVar[] = [
  { name: "NEXT_PUBLIC_GA_ID", purpose: "Google Analytics 4" },
  { name: "NEXT_PUBLIC_CLARITY_ID", purpose: "Microsoft Clarity" },
];

export const MIN_SESSION_SECRET_LENGTH = 32;

const FIX_ENV =
  "Vercel > Project > Settings > Environment Variables (Production). See launch-runbook.md section 2.";

function present(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** True for values copied from a template, such as `<password>` or "change-me". */
export function looksLikePlaceholder(value: string): boolean {
  return /<[^>\s]+>|change[-_ ]?me|placeholder|\byour[-_ ]/i.test(value);
}

export function checkRequiredEnv(env: EnvMap): CheckResult {
  const missing = REQUIRED_ENV.filter(({ name }) => !present(env[name])).map(
    ({ name }) => name,
  );
  const placeholders = REQUIRED_ENV.filter(
    ({ name }) => present(env[name]) && looksLikePlaceholder(env[name]),
  ).map(({ name }) => name);

  if (missing.length === 0 && placeholders.length === 0) {
    return {
      id: "env-required",
      title: "Required production env vars",
      status: "pass",
      detail: `all ${REQUIRED_ENV.length} are set`,
    };
  }
  const parts: string[] = [];
  if (missing.length > 0) parts.push(`missing: ${missing.join(", ")}`);
  if (placeholders.length > 0) {
    parts.push(`still a template value: ${placeholders.join(", ")}`);
  }
  return {
    id: "env-required",
    title: "Required production env vars",
    status: "fail",
    detail: parts.join("; "),
    fix: FIX_ENV,
  };
}

export function checkRecommendedEnv(env: EnvMap): CheckResult {
  const missing = RECOMMENDED_ENV.filter(({ name }) => !present(env[name])).map(
    ({ name }) => name,
  );
  if (missing.length === 0) {
    return {
      id: "env-analytics",
      title: "Analytics IDs (GA4, Clarity)",
      status: "pass",
      detail: "both are set",
    };
  }
  return {
    id: "env-analytics",
    title: "Analytics IDs (GA4, Clarity)",
    status: "warn",
    detail: `not set: ${missing.join(", ")}. The site works, but nothing is measured.`,
    fix: "launch-runbook.md section 5. NEXT_PUBLIC_ values need a redeploy to take effect.",
  };
}

export function checkSessionSecret(env: EnvMap): CheckResult {
  const secret = env.SESSION_SECRET;
  if (!present(secret)) {
    return {
      id: "session-secret",
      title: "SESSION_SECRET strength",
      status: "fail",
      detail: "not set, so admin login cannot work",
      fix: "launch-runbook.md section 2 shows how to generate one.",
    };
  }
  if (secret.trim().length < MIN_SESSION_SECRET_LENGTH) {
    return {
      id: "session-secret",
      title: "SESSION_SECRET strength",
      status: "fail",
      detail: `shorter than ${MIN_SESSION_SECRET_LENGTH} characters, so admin login would throw`,
      fix: "launch-runbook.md section 2 shows how to generate one.",
    };
  }
  return {
    id: "session-secret",
    title: "SESSION_SECRET strength",
    status: "pass",
    detail: `at least ${MIN_SESSION_SECRET_LENGTH} characters`,
  };
}

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "host.docker.internal" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".test")
  );
}

export function checkSiteUrl(raw: string | undefined): CheckResult {
  const base = { id: "site-url", title: "SITE_URL is the real address" };
  const fix = "Set SITE_URL in Production to the final https address. See launch-runbook.md section 6.";
  if (!present(raw)) {
    return {
      ...base,
      status: "fail",
      detail: "not set (the site would fall back to localhost)",
      fix,
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { ...base, status: "fail", detail: "not a valid URL", fix };
  }
  if (isLocalHostname(parsed.hostname)) {
    return {
      ...base,
      status: "fail",
      detail: `points at a local address (${parsed.hostname})`,
      fix,
    };
  }
  if (parsed.protocol !== "https:") {
    return { ...base, status: "fail", detail: "must start with https://", fix };
  }
  if (parsed.hostname.endsWith(".vercel.app")) {
    return {
      ...base,
      status: "warn",
      detail:
        "still the vercel.app address. Fine for a dry run, but email cannot send from it and D1 (the domain) is open.",
      fix,
    };
  }
  if (parsed.pathname !== "/" || parsed.search !== "") {
    return {
      ...base,
      status: "warn",
      detail: "has a path or query; use just https://host",
      fix,
    };
  }
  return { ...base, status: "pass", detail: `https, host ${parsed.hostname}` };
}

/** Cloudflare's published always-pass / always-block / challenge test keys. */
const TURNSTILE_TEST_KEY = /^[123]x0{10,}[A-Z]{2}$/i;

export function isTurnstileTestKey(value: string | undefined): boolean {
  return present(value) && TURNSTILE_TEST_KEY.test(value.trim());
}

export function checkTurnstile(env: EnvMap): CheckResult {
  const base = { id: "turnstile", title: "Turnstile uses real keys" };
  const fix =
    "Create a widget for the live hostname in Cloudflare and replace both keys. See launch-runbook.md section 5.";
  const siteKey = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!present(siteKey) || !present(secret)) {
    return {
      ...base,
      status: "fail",
      detail: "one or both Turnstile keys are not set",
      fix,
    };
  }
  const testVars: string[] = [];
  if (isTurnstileTestKey(siteKey)) testVars.push("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
  if (isTurnstileTestKey(secret)) testVars.push("TURNSTILE_SECRET_KEY");
  if (testVars.length > 0) {
    return {
      ...base,
      status: "fail",
      detail: `Cloudflare test key in use (${testVars.join(", ")}). Test keys do not block bots.`,
      fix,
    };
  }
  return { ...base, status: "pass", detail: "neither key is a Cloudflare test key" };
}

interface ParsedMongoUri {
  hosts: string[];
  database: string;
}

/** Pulls hosts and the database name out of a URI without ever returning the credentials. */
export function parseMongoUri(uri: string): ParsedMongoUri | null {
  const match = /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?#]+)(?:\/([^?#]*))?/i.exec(
    uri.trim(),
  );
  if (!match) return null;
  const hosts = (match[1] ?? "")
    .split(",")
    .map((entry) => entry.replace(/:\d+$/, "").trim())
    .filter(Boolean);
  return { hosts, database: decodeURIComponent(match[2] ?? "") };
}

export function checkMongoUri(raw: string | undefined): CheckResult {
  const base = { id: "mongodb-uri", title: "MONGODB_URI is the production database" };
  const fix = "Use the Atlas connection string ending in /peptideguide. See launch-runbook.md sections 1 and 2.";
  if (!present(raw)) {
    return { ...base, status: "fail", detail: "not set", fix };
  }
  const parsed = parseMongoUri(raw);
  if (!parsed) {
    return { ...base, status: "fail", detail: "not a mongodb:// or mongodb+srv:// string", fix };
  }
  if (parsed.hosts.some(isLocalHostname)) {
    return { ...base, status: "fail", detail: "points at a local database", fix };
  }
  if (parsed.database === "" || parsed.database === "test") {
    return {
      ...base,
      status: "fail",
      detail: "no database name in the URI, so the driver would use 'test'",
      fix,
    };
  }
  return { ...base, status: "pass", detail: `remote host, database "${parsed.database}"` };
}

export function checkDevPreview(env: EnvMap): CheckResult {
  const base = { id: "dev-preview", title: "Dev preview pages are off" };
  if (env.ENABLE_DEV_PREVIEW?.trim() === "1") {
    return {
      ...base,
      status: "fail",
      detail: "ENABLE_DEV_PREVIEW=1 would expose the /dev pages in production",
      fix: "Delete ENABLE_DEV_PREVIEW from the Production environment variables.",
    };
  }
  return { ...base, status: "pass", detail: "not enabled" };
}

export function checkReviewerFlag(flag: boolean): CheckResult {
  const base = {
    id: "reviewer-flag",
    title: "REQUIRE_REVIEWER_TO_PUBLISH is true",
  };
  if (!flag) {
    return {
      ...base,
      status: "fail",
      detail:
        "false in lib/admin/config.ts (this reads the code in this folder, not what is deployed)",
      fix: "Only after a reviewer is contracted (D2). See launch-runbook.md section 7.",
    };
  }
  return {
    ...base,
    status: "pass",
    detail: "true in lib/admin/config.ts (this reads the code in this folder, not what is deployed)",
  };
}

export interface SampleCount {
  model: string;
  collection: string;
  /** Does this collection have a draft/published status? */
  hasStatus: boolean;
  count: number;
}

export interface DatabaseFacts {
  databaseName: string;
  sampleCounts: SampleCount[];
  publishedPeptides: number;
  adminCount: number;
}

export function checkSampleDocs(facts: DatabaseFacts): CheckResult {
  const base = { id: "sample-docs", title: "No sample docs are live" };
  const live = facts.sampleCounts.filter((entry) => entry.count > 0);
  if (live.length === 0) {
    return { ...base, status: "pass", detail: "no document is flagged sample: true" };
  }
  const list = live
    .map(
      (entry) =>
        `${entry.collection}: ${entry.count}${entry.hasStatus ? " published" : " (no draft state, live once seeded)"}`,
    )
    .join("; ");
  return {
    ...base,
    status: "fail",
    detail: `sample: true documents are live. ${list}`,
    fix: "Fix them in content-seed/ (remove sample: true) and re-seed, or unpublish/delete them in /admin. See launch-runbook.md section 7.",
  };
}

export function checkContentSeeded(facts: DatabaseFacts): CheckResult {
  const base = { id: "content-seeded", title: "Production database is seeded" };
  if (facts.publishedPeptides === 0) {
    return {
      ...base,
      status: "fail",
      detail: "no published peptides found",
      fix: "Run pnpm seed against the production URI. See launch-runbook.md section 3.",
    };
  }
  return {
    ...base,
    status: "pass",
    detail: `${facts.publishedPeptides} published peptides found`,
  };
}

export function checkAdminExists(facts: DatabaseFacts): CheckResult {
  const base = { id: "admin-exists", title: "An admin account exists" };
  if (facts.adminCount === 0) {
    return {
      ...base,
      status: "fail",
      detail: "no admin account in the production database",
      fix: "Run pnpm create-admin against the production URI. See launch-runbook.md section 4.",
    };
  }
  return { ...base, status: "pass", detail: "an admin account is saved" };
}

export function databaseUnavailable(reason: string): CheckResult {
  return {
    id: "database",
    title: "Database checks (sample docs, seeded, admin)",
    status: "fail",
    detail: `could not run: ${reason}`,
    fix: "Needs a reachable production MONGODB_URI. In Atlas, check Network Access and the user's password.",
  };
}

/** Removes anything that looks like a connection string from an error message. */
export function redactSecrets(message: string): string {
  return message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "[connection string hidden]");
}

/** Read-only counts. Turns off index/collection auto-creation so nothing is written. */
export async function collectDatabaseFacts(uri: string): Promise<DatabaseFacts> {
  mongoose.set("autoIndex", false);
  mongoose.set("autoCreate", false);
  // Imported after the options above so the models never try to build indexes.
  const { ALL_MODELS, AdminModel, PeptideModel } = await import("@/lib/models");

  const connection = (await connectToDatabase(uri)).connection;
  try {
    const sampleCounts: SampleCount[] = [];
    for (const model of ALL_MODELS) {
      if (!model.schema.path("sample")) continue;
      const hasStatus = Boolean(model.schema.path("status"));
      const filter = hasStatus
        ? { sample: true, status: "published" }
        : { sample: true };
      sampleCounts.push({
        model: model.modelName,
        collection: model.collection.name,
        hasStatus,
        count: await model.countDocuments(filter),
      });
    }
    return {
      databaseName: connection.name,
      sampleCounts,
      publishedPeptides: await PeptideModel.countDocuments({ status: "published" }),
      adminCount: await AdminModel.countDocuments({}),
    };
  } finally {
    await disconnectFromDatabase();
  }
}

export function evaluateEnvChecks(env: EnvMap): CheckResult[] {
  return [
    checkRequiredEnv(env),
    checkSessionSecret(env),
    checkMongoUri(env.MONGODB_URI),
    checkSiteUrl(env.SITE_URL),
    checkTurnstile(env),
    checkDevPreview(env),
    checkRecommendedEnv(env),
    checkReviewerFlag(REQUIRE_REVIEWER_TO_PUBLISH),
  ];
}

export function evaluateDatabaseChecks(facts: DatabaseFacts): CheckResult[] {
  return [checkSampleDocs(facts), checkContentSeeded(facts), checkAdminExists(facts)];
}

export interface Summary {
  pass: number;
  warn: number;
  fail: number;
  ready: boolean;
}

export function summarize(results: readonly CheckResult[]): Summary {
  const count = (status: CheckStatus) =>
    results.filter((result) => result.status === status).length;
  const fail = count("fail");
  return { pass: count("pass"), warn: count("warn"), fail, ready: fail === 0 };
}

const LABEL: Record<CheckStatus, string> = {
  pass: "PASS",
  warn: "WARN",
  fail: "FAIL",
};

export function formatReport(
  results: readonly CheckResult[],
  source: string,
): string {
  const lines: string[] = ["My Peptide Guide: pre-launch check", `Values read from: ${source}`, ""];
  for (const result of results) {
    lines.push(`[${LABEL[result.status]}] ${result.title}`);
    lines.push(`       ${result.detail}`);
    if (result.status !== "pass" && result.fix) {
      lines.push(`       Fix: ${result.fix}`);
    }
  }
  const summary = summarize(results);
  lines.push("");
  lines.push(
    `${summary.pass} passed, ${summary.warn} warning${summary.warn === 1 ? "" : "s"}, ${summary.fail} failed.`,
  );
  lines.push(
    summary.ready
      ? "READY: every blocking check passed. Also confirm D2 (reviewer) and D13 (counsel review) by hand."
      : "NOT READY TO LAUNCH. Fix every FAIL, then run this again.",
  );
  return lines.join("\n");
}

export interface CliOptions {
  envFile?: string;
  help: boolean;
}

/** Accepts `--file=PATH` and `--file PATH`; ignores a literal `--` (pnpm passes it through). */
export function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = { help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? "";
    if (arg === "--") continue;
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--file") {
      const next = argv[index + 1];
      if (!next || next.startsWith("--")) {
        throw new Error("--file needs a file path");
      }
      options.envFile = next;
      index += 1;
    } else if (arg.startsWith("--file=")) {
      const value = arg.slice("--file=".length);
      if (!value) throw new Error("--file needs a file path");
      options.envFile = value;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return options;
}

const USAGE = [
  "Usage:",
  "  pnpm prelaunch:check                     Check this shell's environment",
  "  pnpm prelaunch:check --file=PATH         Check the values in one env file",
  "",
  "Exit code 0 = no blocking problem. Exit code 1 = at least one FAIL.",
].join("\n");

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(USAGE);
    return;
  }

  let env: EnvMap;
  let source: string;
  if (options.envFile) {
    const filePath = path.resolve(process.cwd(), options.envFile);
    if (!existsSync(filePath)) {
      throw new Error(`Env file not found: ${options.envFile}`);
    }
    env = parseEnv(readFileSync(filePath, "utf8"));
    source = `${options.envFile} only (shell values and other .env files are ignored)`;
  } else {
    env = { ...process.env };
    source = "this shell's environment only (no .env file is loaded)";
  }

  const results = evaluateEnvChecks(env);

  const uri = env.MONGODB_URI;
  if (!present(uri)) {
    results.push(databaseUnavailable("MONGODB_URI is not set"));
  } else {
    try {
      results.push(...evaluateDatabaseChecks(await collectDatabaseFacts(uri.trim())));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      results.push(databaseUnavailable(redactSecrets(message)));
    }
  }

  console.log(formatReport(results, source));
  if (!summarize(results).ready) {
    process.exitCode = 1;
  }
}

const isDirectRun =
  typeof process.argv[1] === "string" &&
  process.argv[1].replace(/\\/g, "/").endsWith("scripts/qa/prelaunch-check.ts");

if (isDirectRun) {
  main().catch((error: unknown) => {
    console.error(
      `prelaunch-check error: ${redactSecrets(error instanceof Error ? error.message : String(error))}`,
    );
    process.exitCode = 2;
  });
}
