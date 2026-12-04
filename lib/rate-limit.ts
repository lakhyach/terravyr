import { RateLimiterRedis } from "rate-limiter-flexible";
import { InfrastructureError } from "@/lib/env";
import { getRedisConnection } from "@/lib/queue";

export class RateLimitError extends Error {
  statusCode = 429;

  constructor(public retryAfterSeconds: number) {
    super("Too many requests.");
    this.name = "RateLimitError";
  }
}

export async function enforceRateLimit(key: string, points: number, durationSeconds: number) {
  const limiter = new RateLimiterRedis({
    storeClient: getRedisConnection(),
    keyPrefix: "terravyr",
    points,
    duration: durationSeconds,
  });

  try {
    await withTimeout(limiter.consume(key), 1500, "Rate limit store timed out.");
  } catch (error) {
    if (typeof error === "object" && error && "msBeforeNext" in error) {
      const retryAfterSeconds = Math.max(1, Math.ceil(Number(error.msBeforeNext) / 1000));
      throw new RateLimitError(retryAfterSeconds);
    }
    if (isLoopbackRuntime()) {
      console.warn(`Rate limiter bypassed in local runtime: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    throw new InfrastructureError("Redis rate limit store", ["REDIS_URL"]);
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

async function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race<T>([
      promise,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
