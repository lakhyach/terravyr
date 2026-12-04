import { NextResponse, type NextRequest } from "next/server";
import { cookieName } from "@/lib/session";

const protectedPrefixes = [
  "/account",
  "/activity",
  "/admin",
  "/billing",
  "/copilot",
  "/dashboard",
  "/dds",
  "/debug",
  "/developers",
  "/evidence",
  "/intelligence",
  "/invite",
  "/members",
  "/notifications",
  "/onboarding",
  "/plots",
  "/portal",
  "/profile",
  "/reports",
  "/risk",
  "/settings",
  "/suppliers",
  "/workspace",
  "/workflows",
];

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const protectedRoute = protectedPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

  if (!protectedRoute) return NextResponse.next();

  if (!request.cookies.get(cookieName)?.value) {
    const url = new URL("/signin", request.url);
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/account/:path*",
    "/activity/:path*",
    "/admin/:path*",
    "/billing/:path*",
    "/copilot/:path*",
    "/dashboard/:path*",
    "/dds/:path*",
    "/debug/:path*",
    "/developers/:path*",
    "/evidence/:path*",
    "/intelligence/:path*",
    "/invite/:path*",
    "/members/:path*",
    "/notifications/:path*",
    "/onboarding/:path*",
    "/plots/:path*",
    "/portal/:path*",
    "/profile/:path*",
    "/reports/:path*",
    "/risk/:path*",
    "/settings/:path*",
    "/suppliers/:path*",
    "/workspace/:path*",
    "/workflows/:path*",
  ],
};
