import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "../../app/robots";

const root = join(__dirname, "..", "..");

function source(relativePath: string) {
  return readFileSync(join(root, relativePath), "utf8");
}

/**
 * Public, unauthenticated surfaces are the cheapest thing on the platform to
 * abuse: an open POST endpoint burns database rows, email quota, and AI spend
 * for free, and an unguarded internal route leaks artifacts to anonymous
 * visitors. Both classes of defect were shipped at some point and are invisible
 * to typecheck, lint, and the build, so they are pinned here instead.
 */
describe("public write endpoints are rate limited", () => {
  // Anyone on the internet can POST to these without a session.
  const publicWriteRoutes = [
    "app/api/leads/route.ts",
    "app/api/demos/route.ts",
    "app/api/support/route.ts",
    "app/api/analytics/pageview/route.ts",
  ];

  it.each(publicWriteRoutes)("%s enforces a rate limit", (route) => {
    const code = source(route);
    expect(code, `${route} must import the shared limiter`).toContain("enforceRateLimit");
  });

  it.each(publicWriteRoutes)("%s keys its rate limit on the client IP", (route) => {
    const code = source(route);
    // A limiter keyed on a constant throttles all users together, which is both
    // a false positive for real traffic and useless against a single abuser.
    expect(code).toContain("x-forwarded-for");
  });

  it.each(publicWriteRoutes)("%s answers a limit breach with HTTP 429", (route) => {
    const code = source(route);
    expect(code, `${route} must surface RateLimitError as 429`).toContain("RateLimitError");
    expect(code).toContain("429");
  });
});

describe("internal debug routes are not publicly reachable", () => {
  const debugPage = "app/debug/twin-next/page.tsx";

  it("requires an authenticated admin/owner session", () => {
    const code = source(debugPage);
    // The page must call requireUser() (which redirects anonymous visitors to
    // /signin) and then enforce an admin/owner role before rendering.
    expect(code).toContain("requireUser");
    expect(code).toContain("hasWorkspaceRole");
  });

  it("is gated at the edge proxy so it can never be reached anonymously", () => {
    // In-page guards can be defeated by bundler optimisation (this route
    // previously rendered to anonymous visitors despite an in-page check, and
    // /copilot had the same class of failure). The proxy runs before any page
    // and is the reliable backstop.
    const proxy = source("proxy.ts");
    expect(proxy).toContain('"/debug"');
    expect(proxy).toContain('"/debug/:path*"');
    expect(proxy).toContain('"/copilot"');
    expect(proxy).toContain('"/copilot/:path*"');
  });

  it("is marked noindex so crawlers never surface it", () => {
    expect(source(debugPage)).toContain("noIndex: true");
  });

  it("is disallowed in robots.txt", () => {
    const rules = robots();
    const disallowed = (Array.isArray(rules.rules) ? rules.rules : [rules.rules]).flatMap((rule) => {
      const value = rule?.disallow;
      if (!value) return [];
      return Array.isArray(value) ? value : [value];
    });

    expect(disallowed).toContain("/debug");
  });
});
