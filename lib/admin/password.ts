import { hash, verify, type Options } from "@node-rs/argon2";

/**
 * OWASP-recommended Argon2id parameters (19 MiB memory, 2 iterations, 1 lane).
 * Algorithm `2` is Argon2id (also the @node-rs/argon2 default; passed as a
 * numeric literal so TypeScript isolatedModules does not emit const-enum access).
 */
export const ARGON2_OPTIONS: Options = {
  algorithm: 2,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

let dummyHashPromise: Promise<string> | null = null;

function getDummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hash(
      "mpg-constant-time-dummy-password-never-used",
      ARGON2_OPTIONS,
    );
  }
  return dummyHashPromise;
}

export async function hashAdminPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyAdminPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  if (!passwordHash || !password) {
    return false;
  }
  try {
    return await verify(passwordHash, password, ARGON2_OPTIONS);
  } catch {
    return false;
  }
}

/**
 * Runs an Argon2id verification against a dummy hash when an email does not
 * exist in the database so response latency cannot leak account existence.
 */
export async function verifyDummyPassword(password: string): Promise<void> {
  const dummyHash = await getDummyPasswordHash();
  try {
    await verify(dummyHash, password || "dummy", ARGON2_OPTIONS);
  } catch {
    // Ignore errors; only executed to equalize timing.
  }
}
