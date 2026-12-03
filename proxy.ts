import { NextResponse, type NextRequest } from "next/server";
import {
  getProxyAdminSession,
  isAdminSessionAuthenticated,
} from "@/lib/admin/session";
import { loadProxyRedirectMap } from "@/lib/redirects/proxy-cache";
import { normalizeRoutePath } from "@/lib/schemas/common";
import { buildContentSecurityPolicy, generateNonce } from "@/lib/security/csp";

const DEV_ONLY_PREFIXES = [
  "/dev/preview",
  "/dev/data-test",
  "/dev/consent",
] as const;

function isDevOnlyPath(pathname: string): boolean {
  return DEV_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isAdminApiPath(pathname: string): boolean {
  return pathname === "/api/admin" || pathname.startsWith("/api/admin/");
}

function isAdminPagePath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

/**
 * `/admin/*` renders per request, so it can use a real nonce. The CSP goes on
 * the request (Next.js reads the nonce from it and stamps framework scripts)
 * and on the response (the browser enforces it). Public pages are prerendered
 * and get the allowlist CSP from `next.config.ts` instead.
 */
function nextWithNonceCsp(request: NextRequest): NextResponse {
  const nonce = generateNonce();
  const csp = buildContentSecurityPolicy({
    mode: "nonce",
    nonce,
    isDev: process.env.NODE_ENV === "development",
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

async function hasValidAdminSession(
  request: NextRequest,
  response: NextResponse,
): Promise<boolean> {
  try {
    const session = await getProxyAdminSession(request, response);
    return isAdminSessionAuthenticated(session);
  } catch {
    // Fail closed if the session secret is missing or malformed.
    return false;
  }
}

/**
 * Next.js 16 Proxy:
 * 1. Protects `/api/admin/*` (returns HTTP 401 when unauthenticated) and
 *    `/admin/*` except `/admin/login` (redirects to `/admin/login`).
 * 2. Blocks dev-only preview/test routes with a true HTTP 404 in production
 *    unless ENABLE_DEV_PREVIEW=1.
 * 3. Sends a per-request nonce CSP for `/admin/*` (public pages are static and
 *    get their CSP from `next.config.ts`; see `lib/security/csp.ts`).
 * 4. Serves cached redirects from the `redirects` collection with zero DB
 *    reads per request (backed by `'use cache'` tagged `redirects`).
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isAdminApiPath(pathname)) {
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    const authenticated = await hasValidAdminSession(request, response);
    if (!authenticated) {
      return NextResponse.json(
        { error: "Unauthorized" },
        {
          status: 401,
          headers: {
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
          },
        },
      );
    }
    return response;
  }

  if (isAdminPagePath(pathname)) {
    const normalized = normalizeRoutePath(pathname);
    const isLoginRoute = normalized === "/admin/login";
    const response = nextWithNonceCsp(request);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    const authenticated = await hasValidAdminSession(request, response);

    if (isLoginRoute) {
      if (authenticated) {
        const dashboardRedirect = NextResponse.redirect(
          new URL("/admin", request.url),
        );
        dashboardRedirect.headers.set("X-Robots-Tag", "noindex, nofollow");
        dashboardRedirect.headers.set("Cache-Control", "no-store");
        return dashboardRedirect;
      }
      return response;
    }

    if (!authenticated) {
      const loginUrl = new URL("/admin/login", request.url);
      if (normalized !== "/admin") {
        loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
      }
      const loginRedirect = NextResponse.redirect(loginUrl);
      loginRedirect.headers.set("X-Robots-Tag", "noindex, nofollow");
      loginRedirect.headers.set("Cache-Control", "no-store");
      return loginRedirect;
    }

    return response;
  }

  if (
    isDevOnlyPath(pathname) &&
    process.env.NODE_ENV === "production" &&
    process.env.ENABLE_DEV_PREVIEW !== "1"
  ) {
    return NextResponse.rewrite(new URL("/_dev-preview-not-found", request.url), {
      status: 404,
    });
  }

  const normalized = normalizeRoutePath(pathname);
  const redirects = await loadProxyRedirectMap(request.nextUrl.origin);
  const match = redirects.get(normalized);

  if (match) {
    const destination = new URL(match.to, request.url);
    if (request.nextUrl.search && !destination.search) {
      destination.search = request.nextUrl.search;
    }
    return NextResponse.redirect(destination, match.code);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/admin/:path*",
    /*
     * Run on page routes and /api/admin/*; skip other API routes, Next.js internals, and static files.
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml)$).*)",
  ],
};
