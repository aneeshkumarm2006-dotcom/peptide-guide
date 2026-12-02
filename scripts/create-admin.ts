import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import qrcode from "qrcode-terminal";
import { loadLocalEnv } from "@/scripts/seed/load-env";
import { connectToDatabase, disconnectFromDatabase } from "@/lib/db";
import { AdminModel, RateLimitModel } from "@/lib/models/operations";
import { adminSchema } from "@/lib/schemas/operations";
import {
  MIN_ADMIN_PASSWORD_LENGTH,
  adminEmailInputSchema,
  adminPasswordInputSchema,
  assertSafeForDevFixture,
} from "@/lib/admin/create-admin-helpers";
import { hashAdminPassword } from "@/lib/admin/password";
import { buildTotpUri, generateTotpSecret } from "@/lib/admin/totp";

const DEV_FIXTURE_RELATIVE_PATH = path.join("e2e", ".fixtures", "admin.json");

interface DevAdminFixture {
  email: string;
  password: string;
  totpSecret: string;
  createdAt: string;
}

function renderQrCode(uri: string): Promise<string> {
  return new Promise((resolve) => {
    qrcode.generate(uri, { small: true }, (output) => {
      resolve(output);
    });
  });
}

async function promptText(question: string): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: Boolean(process.stdin.isTTY),
  });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

async function promptSecret(question: string): Promise<string> {
  let muted = false;
  const mutedOutput = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) {
        process.stdout.write(chunk, encoding);
      }
      callback();
    },
  });

  const rl = createInterface({
    input: process.stdin,
    output: mutedOutput,
    terminal: Boolean(process.stdin.isTTY),
  });

  try {
    process.stdout.write(question);
    muted = true;
    const answer = await rl.question("");
    muted = false;
    process.stdout.write("\n");
    return answer;
  } finally {
    rl.close();
  }
}

async function upsertAdminRecord(params: {
  email: string;
  password: string;
  totpSecret: string;
  replaceAll?: boolean;
}): Promise<void> {
  const passwordHash = await hashAdminPassword(params.password);
  const validated = adminSchema.parse({
    email: params.email,
    passwordHash,
    totpSecret: params.totpSecret,
    lastLoginAt: null,
  });

  await Promise.all([
    AdminModel.createIndexes(),
    RateLimitModel.createIndexes(),
  ]);

  if (params.replaceAll) {
    await AdminModel.deleteMany({ email: { $ne: validated.email } });
  }

  await AdminModel.findOneAndUpdate(
    { email: validated.email },
    {
      $set: {
        email: validated.email,
        passwordHash: validated.passwordHash,
        totpSecret: validated.totpSecret,
        lastLoginAt: null,
      },
    },
    { upsert: true, returnDocument: "after" },
  );
}

async function runDevFixtureMode(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  assertSafeForDevFixture({
    nodeEnv: process.env.NODE_ENV,
    mongoUri,
  });

  const fixturePath = path.join(process.cwd(), DEV_FIXTURE_RELATIVE_PATH);

  // Remove any previously generated dev-fixture admin email so re-runs stay tidy.
  let previousEmail: string | null = null;
  if (existsSync(fixturePath)) {
    try {
      const raw = await readFile(fixturePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<DevAdminFixture>;
      if (typeof parsed.email === "string" && parsed.email.endsWith(".test")) {
        previousEmail = parsed.email.trim().toLowerCase();
      }
    } catch {
      // Ignore corrupt prior fixture file; it will be overwritten below.
    }
  }

  const suffix = randomBytes(4).toString("hex");
  const email = `dev-admin-${suffix}@localhost.test`;
  const password = randomBytes(24).toString("base64url");
  const totpSecret = generateTotpSecret();

  await connectToDatabase(mongoUri);
  try {
    if (previousEmail) {
      await AdminModel.deleteOne({ email: previousEmail });
    }
    await upsertAdminRecord({
      email,
      password,
      totpSecret,
      replaceAll: false,
    });
  } finally {
    await disconnectFromDatabase();
  }

  const fixture: DevAdminFixture = {
    email,
    password,
    totpSecret,
    createdAt: new Date().toISOString(),
  };

  await mkdir(path.dirname(fixturePath), { recursive: true });
  await writeFile(fixturePath, `${JSON.stringify(fixture, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });

  // Never print the generated password or TOTP secret to stdout.
  console.log(
    `Dev admin fixture created (${email}) and saved to ${DEV_FIXTURE_RELATIVE_PATH}.`,
  );
}

async function runInteractiveMode(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error(
      "MONGODB_URI is not set. Configure project/.env.local before running create-admin.",
    );
  }

  await connectToDatabase(mongoUri);
  try {
    const existing = await AdminModel.findOne().select({ email: 1 }).lean();
    if (existing) {
      const answer = await promptText(
        `An admin account already exists (${existing.email}). Replace it? (y/N): `,
      );
      if (answer.toLowerCase() !== "y" && answer.toLowerCase() !== "yes") {
        console.log("Cancelled. Existing admin account left unchanged.");
        return;
      }
    }

    const rawEmail = await promptText("Admin email: ");
    const emailResult = adminEmailInputSchema.safeParse(rawEmail);
    if (!emailResult.success) {
      throw new Error(emailResult.error.issues[0]?.message ?? "Invalid email.");
    }

    const password = await promptSecret(
      `Admin password (min ${MIN_ADMIN_PASSWORD_LENGTH} characters): `,
    );
    const passwordResult = adminPasswordInputSchema.safeParse(password);
    if (!passwordResult.success) {
      throw new Error(
        passwordResult.error.issues[0]?.message ?? "Invalid password.",
      );
    }

    const confirmPassword = await promptSecret("Confirm password: ");
    if (confirmPassword !== password) {
      throw new Error("Passwords did not match.");
    }

    const totpSecret = generateTotpSecret();
    const otpauthUri = buildTotpUri(emailResult.data, totpSecret);

    await upsertAdminRecord({
      email: emailResult.data,
      password: passwordResult.data,
      totpSecret,
      replaceAll: true,
    });

    const asciiQr = await renderQrCode(otpauthUri);

    console.log("");
    console.log(`Admin account saved for ${emailResult.data}.`);
    console.log(
      "Scan this QR code in your authenticator app (or enter the otpauth URI manually):",
    );
    console.log("");
    console.log(asciiQr);
    console.log(`otpauth URI: ${otpauthUri}`);
    console.log("");
    console.log("Store a backup of your authenticator setup securely.");
  } finally {
    await disconnectFromDatabase();
  }
}

async function main(): Promise<void> {
  loadLocalEnv();
  const args = new Set(process.argv.slice(2));

  if (args.has("--help") || args.has("-h")) {
    console.log("Usage:");
    console.log("  pnpm create-admin                Interactive admin setup");
    console.log(
      "  pnpm create-admin -- --dev-fixture  Generate local Playwright dev admin fixture",
    );
    return;
  }

  if (args.has("--dev-fixture")) {
    await runDevFixtureMode();
    return;
  }

  await runInteractiveMode();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`create-admin error: ${message}`);
  process.exitCode = 1;
});
