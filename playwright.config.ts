import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100";
const useExternalServer = Boolean(process.env.PLAYWRIGHT_BASE_URL);
const hasProductionBuild = existsSync(".next/BUILD_ID");

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: useExternalServer
    ? undefined
    : {
        command: hasProductionBuild
          ? "pnpm exec next start -p 3100 -H 127.0.0.1"
          : "pnpm exec next dev -p 3100 -H 127.0.0.1",
        env: {
          ...process.env,
          ENABLE_DEV_PREVIEW: "1",
        },
        url: baseURL,
        reuseExistingServer: false,
        timeout: 120_000,
      },
});
