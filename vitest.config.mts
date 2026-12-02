import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules", ".next", "tests/e2e/**"],
    coverage: {
      provider: "v8",
      // Only the calculator maths is held to a coverage bar. `pnpm test` runs
      // with --coverage, so the thresholds below fail the run if they slip.
      include: ["lib/calc/**/*.ts"],
      exclude: ["lib/calc/**/*.test.ts", "lib/calc/index.ts"],
      reporter: ["text", "json-summary"],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
});
