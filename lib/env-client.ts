/**
 * Public (`NEXT_PUBLIC_*`) values for browser and shared code, read without Zod
 * so client components do not pull the validation library into the page bundle.
 * `lib/env.ts` keeps the full schema for server code and tests.
 */
export interface PublicEnv {
  NEXT_PUBLIC_GA_ID: string | undefined;
  NEXT_PUBLIC_CLARITY_ID: string | undefined;
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: string | undefined;
}

function blankToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function getPublicEnv(): PublicEnv {
  // Explicit literal lookups let Next.js inline public env vars in client bundles.
  return {
    NEXT_PUBLIC_GA_ID: blankToUndefined(process.env.NEXT_PUBLIC_GA_ID),
    NEXT_PUBLIC_CLARITY_ID: blankToUndefined(process.env.NEXT_PUBLIC_CLARITY_ID),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: blankToUndefined(
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    ),
  };
}
