import { NextResponse, type NextRequest } from "next/server";

import { paths } from "~/src/lib/paths";

import {
  contentSecurityPolicy,
  publicContentSecurityPolicy,
} from "../security-headers";

// Invitation links stay open to users who already belong to an organization.
const onboardingRoute = "/auth/join-organization";

function isOnboardingRoute(pathname: string) {
  return (
    pathname === onboardingRoute || pathname.startsWith(`${onboardingRoute}/`)
  );
}

// NextURL keeps the base path (e.g. /kyren behind the gateway); new URL() would drop it.
function appUrl(request: NextRequest, path: string) {
  const url = request.nextUrl.clone();
  const target = new URL(path, "http://app.invalid");

  url.pathname = target.pathname;
  url.search = target.search;

  return url;
}

/** Pages that need a signed-in, verified person. */
export const protectedPrefixes = [
  "/dashboard",
  "/overview",
  "/projects",
  "/settings",
  "/docs",
  "/tasks",
  "/module-disabled",
  "/inbox",
  "/files",
  "/chat",
  "/admin",
  "/platform",
  "/calendar",
  "/hr",
  "/mail",
  "/payroll",
  "/payslip",
  "/tickets",
  "/whiteboards",
  "/auth/create-organization",
  "/auth/join-organization",
  "/auth/two-factor-required",
  "/auth/invite",
];

function isProtected(pathname: string) {
  return protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * The marketing site is prerendered and served from the CDN, so it cannot use
 * a per-request CSP nonce. Every route here must stay static and free of user
 * data; a route that needs either belongs outside these prefixes.
 */
export const publicPrefixes = [
  "/about",
  "/changelog",
  "/cookies",
  "/documentation",
  "/dpa",
  "/modules",
  "/pricing",
  "/privacy",
  "/roadmap",
  "/security",
  "/status",
  "/subprocessors",
  "/terms",
];

function isPublicPage(pathname: string) {
  return (
    pathname === "/" ||
    publicPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  );
}

/**
 * Optimistic pre-filter, not the authorization boundary: it keeps signed-out
 * visitors out of the app shell and attaches a CSP. Tenant access is enforced
 * where the data is read — `assertProtectedContext` in every tRPC procedure
 * and `getDashboardContext()` in the workspace layout — so a path that slips
 * past this matcher must never be the only thing protecting data.
 *
 * Whether the page may be shown, or where to send the person instead.
 */
async function signInGate(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!isProtected(pathname)) return null;

  // Loaded only when a protected page is requested: the marketing site never
  // pays to initialize the auth and database stack.
  const { auth } = await import("@kyren/auth");

  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    const signInUrl = appUrl(request, paths.auth.signIn());

    // Invite links come back to the invitation after signing in.
    if (pathname.startsWith("/auth/invite/")) {
      signInUrl.searchParams.set("redirectTo", pathname);
    }

    return NextResponse.redirect(signInUrl);
  }

  if (!session.user.emailVerified) {
    return NextResponse.redirect(
      appUrl(request, paths.auth.verifyEmail(session.user.email)),
    );
  }

  if (isOnboardingRoute(pathname)) {
    const organizations = await auth.api.listOrganizations({
      headers: request.headers,
    });

    if (organizations.length > 0) {
      return NextResponse.redirect(appUrl(request, paths.dashboard()));
    }
  }

  return null;
}

/**
 * Every signed-in page gets a fresh nonce: its scripts run only with it (see
 * the CSP). Next.js reads it from the request's CSP header and puts it on its
 * own scripts; the providers in the workspace and auth layouts read `x-nonce`
 * for the inline scripts they add.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const redirect = await signInGate(request);

  if (redirect) return redirect;

  if (isPublicPage(pathname)) {
    const response = NextResponse.next();

    response.headers.set(
      "content-security-policy",
      publicContentSecurityPolicy(),
    );

    return response;
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);

  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set("content-security-policy", policy);

  return response;
}

export const config = {
  // Every page. API routes, Next's build output and known static assets are
  // skipped; the extension list is explicit so page routes containing a dot
  // (e.g. /docs/v1.2) still get the auth gate and the CSP.
  matcher: [
    "/((?!api/|_next/|_vercel/|.*\\.(?:avif|css|eot|gif|ico|jpe?g|js|json|map|mjs|mp4|otf|png|svg|ttf|txt|webm|webmanifest|webp|woff2?|xml)$).*)",
  ],
};
