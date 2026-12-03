/**
 * Content Security Policy builders (techstack §12).
 *
 * Two policies, because the site has two kinds of route:
 *
 * 1. `static`: every public page. With `cacheComponents` the HTML is prerendered
 *    at build time, so there is no request to attach a nonce to and Next.js
 *    cannot nonce the inline RSC bootstrap scripts. These routes get a strict
 *    host allowlist plus `'unsafe-inline'` for scripts. Set in `next.config.ts`.
 * 2. `nonce`: `/admin/*`, which renders per request (`await connection()`).
 *    `proxy.ts` mints a nonce for each request and sends a nonce plus
 *    `'strict-dynamic'` policy, with no `'unsafe-inline'` for scripts.
 */

export type CspMode = "static" | "nonce";

export interface CspOptions {
  mode: CspMode;
  /** Required when `mode` is `nonce`. */
  nonce?: string;
  /** Dev needs `'unsafe-eval'` (React stack rebuilding) and websocket HMR. */
  isDev?: boolean;
}

/** Third parties the public site is allowed to talk to, grouped by purpose. */
export const CSP_SOURCES = {
  /** Cloudflare Turnstile (contact form, newsletter). */
  turnstile: ["https://challenges.cloudflare.com"],
  /** GA4 via gtag.js. */
  googleAnalyticsScript: ["https://www.googletagmanager.com"],
  googleAnalyticsConnect: [
    "https://www.google-analytics.com",
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://*.googletagmanager.com",
    "https://stats.g.doubleclick.net",
  ],
  googleAnalyticsImg: [
    "https://www.google-analytics.com",
    "https://*.google-analytics.com",
    "https://www.googletagmanager.com",
  ],
  /** Microsoft Clarity. */
  clarityScript: ["https://www.clarity.ms", "https://scripts.clarity.ms"],
  clarityConnect: ["https://*.clarity.ms", "https://c.bing.com"],
  clarityImg: ["https://*.clarity.ms", "https://c.bing.com"],
  /** Cloudinary delivery (images) and upload API (admin). */
  cloudinaryImg: ["https://res.cloudinary.com"],
  cloudinaryConnect: ["https://api.cloudinary.com"],
  /** Vercel Analytics and Speed Insights (dev builds load from va.vercel-scripts.com). */
  vercelScript: ["https://va.vercel-scripts.com"],
  vercelConnect: ["https://va.vercel-scripts.com"],
} as const;

function join(...groups: ReadonlyArray<readonly string[]>): string[] {
  return groups.flat();
}

/** Random per-request nonce. Uses Web Crypto so it works in any Next.js runtime. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function buildContentSecurityPolicy(options: CspOptions): string {
  const { mode, nonce, isDev = false } = options;
  if (mode === "nonce" && !nonce) {
    throw new Error("A nonce is required for the nonce-based CSP");
  }

  const scriptSrc =
    mode === "nonce"
      ? [
          "'self'",
          `'nonce-${nonce}'`,
          "'strict-dynamic'",
          ...(isDev ? ["'unsafe-eval'"] : []),
        ]
      : [
          "'self'",
          "'unsafe-inline'",
          ...(isDev ? ["'unsafe-eval'"] : []),
          ...join(
            CSP_SOURCES.turnstile,
            CSP_SOURCES.googleAnalyticsScript,
            CSP_SOURCES.clarityScript,
            CSP_SOURCES.vercelScript,
          ),
        ];

  // Element styles take the nonce on /admin; style attributes stay allowed
  // because server-rendered markup (Radix, charts) uses them and they cannot run code.
  const styleSrc =
    mode === "nonce" && !isDev
      ? ["'self'", `'nonce-${nonce}'`]
      : ["'self'", "'unsafe-inline'"];

  const directives: Array<[string, readonly string[]]> = [
    ["default-src", ["'self'"]],
    ["script-src", scriptSrc],
    ["style-src", styleSrc],
    ...(mode === "nonce" && !isDev
      ? ([["style-src-attr", ["'unsafe-inline'"]]] as Array<
          [string, readonly string[]]
        >)
      : []),
    [
      "img-src",
      [
        "'self'",
        "data:",
        "blob:",
        ...join(
          CSP_SOURCES.cloudinaryImg,
          CSP_SOURCES.googleAnalyticsImg,
          CSP_SOURCES.clarityImg,
        ),
      ],
    ],
    ["font-src", ["'self'"]],
    [
      "connect-src",
      [
        "'self'",
        ...(isDev ? ["ws://localhost:*", "ws://127.0.0.1:*"] : []),
        ...join(
          CSP_SOURCES.turnstile,
          CSP_SOURCES.googleAnalyticsConnect,
          CSP_SOURCES.clarityConnect,
          CSP_SOURCES.cloudinaryConnect,
          CSP_SOURCES.vercelConnect,
        ),
      ],
    ],
    ["frame-src", [...CSP_SOURCES.turnstile]],
    ["worker-src", ["'self'", "blob:"]],
    ["manifest-src", ["'self'"]],
    ["media-src", ["'self'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];

  return directives
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/** Headers that do not depend on the route or on a nonce. */
export const STATIC_SECURITY_HEADERS: ReadonlyArray<{
  key: string;
  value: string;
}> = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  // Belt and braces for browsers that ignore CSP frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
];

/** True for the routes that get the nonce-based policy from `proxy.ts`. */
export function usesNoncePolicy(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}
