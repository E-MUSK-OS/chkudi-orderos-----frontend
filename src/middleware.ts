import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that are publicly accessible without authentication
const PUBLIC_PATHS = [
  "/",
  "/features",
  "/marketplaces",
  "/about",
  "/about-us",
  "/contact",
  "/contact-us",
  "/privacy",
  "/privacy-policy",
  "/terms",
  "/terms-and-conditions",
  "/terms-conditions",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/offline",
  "/printbridge",
];

// Routes accessible only to unauthenticated visitors
const AUTH_ONLY_PATHS = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
];

function isPublic(pathname: string): boolean {
  const clean = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  if (clean === "/" || clean === "") return true;
  return PUBLIC_PATHS.some((p) => p !== "/" && (clean === p || clean.startsWith(p + "/")));
}

function isAuthOnly(pathname: string): boolean {
  const clean = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  return AUTH_ONLY_PATHS.some((p) => clean === p || clean.startsWith(p + "/"));
}

function isJwtStructurallyValidAndUnexpired(token?: string): boolean {
  if (!token || token === "null" || token === "undefined" || token.trim() === "") {
    return false;
  }
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Bypass Next.js internals, API endpoints, uploads, and static assets
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/uploads") ||
    pathname === "/favicon.ico" ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|eot)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("accessToken")?.value;
  const hasValidToken = isJwtStructurallyValidAndUnexpired(token);

  // 2. Redirect logged-in users away from /login, /signup, etc. to /dashboard
  if (hasValidToken && isAuthOnly(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // 3. Allow public pages for everyone
  if (isPublic(pathname)) {
    return NextResponse.next();
  }

  // 4. Protected routes are verified by DashboardLayout via /auth/me (supports cross-origin/subdomain HttpOnly cookies)
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files and Next internals
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
