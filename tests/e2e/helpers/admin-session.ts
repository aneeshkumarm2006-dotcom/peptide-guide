import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { generate } from "otplib";

interface DevAdminFixture {
  email: string;
  password: string;
  totpSecret: string;
}

const FIXTURE_PATH = path.join(process.cwd(), "e2e", ".fixtures", "admin.json");

export function loadDevAdminFixture(): DevAdminFixture {
  if (!existsSync(FIXTURE_PATH)) {
    throw new Error(
      `Missing ${FIXTURE_PATH}. Run "pnpm create-admin -- --dev-fixture" before running admin Playwright tests.`,
    );
  }
  const parsed = JSON.parse(
    readFileSync(FIXTURE_PATH, "utf8"),
  ) as Partial<DevAdminFixture>;
  if (!parsed.email || !parsed.password || !parsed.totpSecret) {
    throw new Error(`Invalid admin fixture format in ${FIXTURE_PATH}.`);
  }
  return {
    email: parsed.email,
    password: parsed.password,
    totpSecret: parsed.totpSecret,
  };
}

/** Password + TOTP sign-in with the local dev fixture. Ends on the dashboard. */
export async function signInAsAdmin(page: Page): Promise<void> {
  const fixture = loadDevAdminFixture();
  await page.goto("/admin/login");
  await page.getByLabel(/Email/i).fill(fixture.email);
  await page.getByLabel(/Password/i).fill(fixture.password);
  await page.getByRole("button", { name: "Continue" }).click();

  const totpInput = page.getByLabel(/Authenticator code/i);
  await expect(totpInput).toBeVisible();
  await totpInput.fill(await generate({ secret: fixture.totpSecret }));
  await page.getByRole("button", { name: "Sign in" }).click();
  // Generous timeout: argon2 + Mongo are slow when several specs sign in at once.
  await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
}
