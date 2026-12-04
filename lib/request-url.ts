import type { NextRequest } from "next/server";
import { getEnv } from "@/lib/env";

export function publicRequestUrl(request: NextRequest, path: string) {
  // Password-reset, invite, verification, and supplier links are bearer
  // credentials. Never let an untrusted forwarded Host header choose their
  // destination. Production uses the configured canonical origin; local
  // development may use the request host.
  const configuredAppUrl = getEnv("APP_URL");
  if (configuredAppUrl) {
    try {
      const configured = new URL(configuredAppUrl);
      if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "::1", "0.0.0.0"].includes(configured.hostname)) {
        return new URL(path, configured);
      }
    } catch {
      // Environment validation reports malformed APP_URL; retain a safe local
      // fallback so error pages do not throw while running locally.
    }
  }

  const host = request.headers.get("host") || request.nextUrl.host;
  const proto = request.nextUrl.protocol.replace(":", "") || "http";

  if (!host || host.startsWith("0.0.0.0")) {
    const appUrl = getEnv("APP_URL") || `${proto}://localhost:${request.nextUrl.port || "3000"}`;
    return new URL(path, appUrl);
  }

  return new URL(path, `${proto}://${host}`);
}
