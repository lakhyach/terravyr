import { createHmac } from "node:crypto";
import { getPrisma } from "@/lib/db";
import { InfrastructureError, requireAuthSecret } from "@/lib/env";

export class RateLimitError extends Error {
  statusCode = 429;

  constructor(public retryAfterSeconds: number) {
    super("Too many requests.");
    this.name = "RateLimitError";
  }
}

/**
 * A shared, atomic fixed-window limiter backed by PostgreSQL. This keeps
 * authentication and API limits consistent across serverless instances without
 * requiring a separate Redis service.
 */
export async function enforceRateLimit(key: string, points: number, durationSeconds: number) {
  if (!Number.isInteger(points) || points < 1 || !Number.isInteger(durationSeconds) || durationSeconds < 1) {
    throw new Error("Rate limit points and duration must be positive integers.");
  }

  // Broad E2E journeys repeatedly authenticate the same synthetic accounts.
  // Relax only the sign-in bucket in the explicitly marked loopback test app;
  // production and public signup rate limits remain unchanged.
  if (
    process.env.TERRAVYR_E2E_RELAX_SIGNIN_LIMIT === "1" &&
    key.startsWith("signin:") &&
    isLoopbackRuntime()
  ) {
    return;
  }

  const now = Date.now();
  const durationMs = durationSeconds * 1000;
  const windowStart = new Date(Math.floor(now / durationMs) * durationMs);
  const windowEnd = new Date(windowStart.getTime() + durationMs);
  const secret = requireAuthSecret();
  const keyHash = createHmac("sha256", secret).update(key).digest("hex");

  try {
    const prisma = getPrisma();
    const rows = await prisma.$queryRaw<Array<{ points: number }>>`
      INSERT INTO "RateLimitWindow" ("key", "windowStart", "expiresAt", "points")
      VALUES (${keyHash}, ${windowStart}, ${windowEnd}, 1)
      ON CONFLICT ("key") DO UPDATE SET
        "points" = CASE
          WHEN "RateLimitWindow"."windowStart" = EXCLUDED."windowStart"
            THEN "RateLimitWindow"."points" + 1
          ELSE 1
        END,
        "windowStart" = EXCLUDED."windowStart",
        "expiresAt" = EXCLUDED."expiresAt"
      RETURNING "points"
    `;
    const consumed = Number(rows[0]?.points ?? 0);

    if (consumed > points) {
      throw new RateLimitError(Math.max(1, Math.ceil((windowEnd.getTime() - now) / 1000)));
    }

    // Expired keys are harmless but should not accumulate indefinitely.
    if (Math.random() < 0.01) {
      void prisma.$executeRaw`DELETE FROM "RateLimitWindow" WHERE "expiresAt" < NOW() - INTERVAL '1 day'`
        .catch(() => undefined);
    }
  } catch (error) {
    if (error instanceof RateLimitError) throw error;
    if (isLoopbackRuntime()) {
      console.warn(`Rate limiter bypassed in local runtime: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    throw new InfrastructureError("PostgreSQL rate limit store", ["DATABASE_URL"]);
  }
}

function isLoopbackRuntime() {
  const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "";
  if (!appUrl) return process.env.NODE_ENV !== "production";
  try {
    const hostname = new URL(appUrl).hostname;
    return ["localhost", "127.0.0.1", "::1", "0.0.0.0"].includes(hostname);
  } catch {
    return process.env.NODE_ENV !== "production";
  }
}
