import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Loads `.env.local` and `.env` into `process.env` using Node 24's native
 * `process.loadEnvFile` without overwriting variables already set in the shell.
 */
export function loadLocalEnv(cwd = process.cwd()): void {
  const candidates = [
    path.join(cwd, ".env.local"),
    path.join(cwd, ".env"),
  ];

  for (const filePath of candidates) {
    if (existsSync(filePath) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(filePath);
    }
  }
}
