import { describe, expect, it } from "vitest";
import {
  CSP_SOURCES,
  STATIC_SECURITY_HEADERS,
  buildContentSecurityPolicy,
  generateNonce,
  usesNoncePolicy,
} from "@/lib/security/csp";

function directive(policy: string, name: string): string[] {
  const found = policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `));
  return found ? found.split(" ").slice(1) : [];
}

describe("static (allowlist) CSP for prerendered pages", () => {
  const policy = buildContentSecurityPolicy({ mode: "static" });

  it("locks framing, plugins, base URI and form targets", () => {
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
    expect(directive(policy, "base-uri")).toEqual(["'self'"]);
    expect(directive(policy, "form-action")).toEqual(["'self'"]);
    expect(directive(policy, "default-src")).toEqual(["'self'"]);
  });

  it("allows only the named third-party script hosts, with no eval in production", () => {
    const scripts = directive(policy, "script-src");
    expect(scripts).toContain("'self'");
    expect(scripts).toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(scripts).not.toContain("*");
    expect(scripts).toContain("https://challenges.cloudflare.com");
    expect(scripts).toContain("https://www.googletagmanager.com");
    expect(scripts).toContain("https://www.clarity.ms");
    expect(scripts).toContain("https://va.vercel-scripts.com");
  });

  it("allows GA4, Clarity, Turnstile and Cloudinary where they need to connect or render", () => {
    expect(directive(policy, "img-src")).toContain("https://res.cloudinary.com");
    expect(directive(policy, "connect-src")).toContain("https://www.google-analytics.com");
    expect(directive(policy, "connect-src")).toContain("https://*.clarity.ms");
    expect(directive(policy, "connect-src")).toContain("https://challenges.cloudflare.com");
    expect(directive(policy, "frame-src")).toEqual(["https://challenges.cloudflare.com"]);
  });

  it("adds eval and websockets only in dev", () => {
    const dev = buildContentSecurityPolicy({ mode: "static", isDev: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "connect-src")).toContain("ws://localhost:*");
    expect(directive(policy, "connect-src")).not.toContain("ws://localhost:*");
  });
});

describe("nonce CSP for /admin", () => {
  it("requires a nonce", () => {
    expect(() => buildContentSecurityPolicy({ mode: "nonce" })).toThrow(/nonce/);
  });

  it("uses nonce + strict-dynamic and drops unsafe-inline for scripts", () => {
    const policy = buildContentSecurityPolicy({ mode: "nonce", nonce: "abc123==" });
    const scripts = directive(policy, "script-src");
    expect(scripts).toEqual(["'self'", "'nonce-abc123=='", "'strict-dynamic'"]);
    expect(directive(policy, "style-src")).toEqual(["'self'", "'nonce-abc123=='"]);
    expect(directive(policy, "style-src-attr")).toEqual(["'unsafe-inline'"]);
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
  });

  it("relaxes only styles and adds eval in dev", () => {
    const policy = buildContentSecurityPolicy({ mode: "nonce", nonce: "n", isDev: true });
    expect(directive(policy, "script-src")).toContain("'unsafe-eval'");
    expect(directive(policy, "script-src")).not.toContain("'unsafe-inline'");
    expect(directive(policy, "style-src")).toContain("'unsafe-inline'");
    expect(directive(policy, "style-src-attr")).toEqual([]);
  });
});

describe("nonce generation and routing", () => {
  it("makes a fresh base64 nonce each call", () => {
    const first = generateNonce();
    const second = generateNonce();
    expect(first).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(first).not.toBe(second);
  });

  it("applies the nonce policy to /admin routes only", () => {
    expect(usesNoncePolicy("/admin")).toBe(true);
    expect(usesNoncePolicy("/admin/login")).toBe(true);
    expect(usesNoncePolicy("/admin/peptides/new")).toBe(true);
    expect(usesNoncePolicy("/administrators")).toBe(false);
    expect(usesNoncePolicy("/")).toBe(false);
    expect(usesNoncePolicy("/api/admin/session")).toBe(false);
  });
});

describe("static security headers", () => {
  const byKey = new Map(STATIC_SECURITY_HEADERS.map((h) => [h.key, h.value]));

  it("sends HSTS, nosniff, referrer and permissions policies", () => {
    expect(byKey.get("Strict-Transport-Security")).toMatch(/^max-age=\d{8,}; includeSubDomains$/);
    expect(byKey.get("X-Content-Type-Options")).toBe("nosniff");
    expect(byKey.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(byKey.get("Permissions-Policy")).toContain("camera=()");
    expect(byKey.get("X-Frame-Options")).toBe("DENY");
  });

  it("keeps every allowlisted source on https", () => {
    for (const hosts of Object.values(CSP_SOURCES)) {
      for (const host of hosts) {
        expect(host.startsWith("https://")).toBe(true);
      }
    }
  });
});
