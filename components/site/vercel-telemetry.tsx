import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

/**
 * Vercel Web Analytics and Speed Insights (techstack §10).
 *
 * Both are cookieless, so they need no consent. They render only when the build
 * runs on Vercel (`VERCEL=1`); locally and in CI they render nothing, because
 * the `/_vercel/*` scripts do not exist off-platform and would 404.
 */
export function VercelTelemetry() {
  if (process.env.VERCEL !== "1") {
    return null;
  }
  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}
