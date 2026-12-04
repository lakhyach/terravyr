import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/**
 * Authorize a cron/scheduler request.
 *
 * The secret comes from CRON_SECRET. Comparison is constant-time so the
 * verified token cannot be leaked via timing.
 *
 * CRITICAL: this fails CLOSED. If CRON_SECRET is not configured the request is
 * rejected, not allowed. The previous implementation returned `true` when the
 * secret was missing, which meant every mutating batch job (evidence lifecycle,
 * GFW scans) was callable by anyone on the public internet the moment the env
 * var was absent or typo'd. In production CRON_SECRET is always set, so this
 * only ever blocks in misconfigured environments, which is exactly what we want.
 */
export function isCronAuthorized(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;

  const header = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;

  const provided = header.slice(prefix.length);
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
