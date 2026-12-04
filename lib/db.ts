import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { requireEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

type ExtendedPrisma = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma?: ExtendedPrisma;
};

// Throttle benign transient-connection logs so they inform without spamming.
let transientLogCount = 0;
let lastTransientLoggedAt = 0;

function logTransient(sample: string) {
  transientLogCount += 1;
  const now = Date.now();
  if (now - lastTransientLoggedAt > 60_000) {
    // Benign + auto-recovered (Neon cold-start / idle recycle), so log at debug
    // level: available when debugging, but no console noise during normal runs.
    logger.debug(
      { suppressed: transientLogCount, sample },
      "Transient Postgres blips (Neon cold-start / idle recycle) — auto-recovered by the retry layer",
    );
    lastTransientLoggedAt = now;
    transientLogCount = 0;
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry a database operation through transient failures. Neon's serverless
 * compute scales to zero after inactivity; the first queries after a cold-start
 * fail with "Can't reach database server" / "Connection terminated" until the
 * compute wakes (usually < 3s). This rides that out with capped backoff.
 */
async function retryTransient<T>(operation: () => Promise<T>, attempts = 6): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === attempts || !isTransientDatabaseError(error)) throw error;
      logTransient(error instanceof Error ? error.message : String(error));
      await delay(Math.min(1500, 250 * attempt)); // 250,500,750,1000,1250ms ≈ ≤3.75s total
    }
  }
  throw lastError;
}

function createPrismaClient() {
  const { DATABASE_URL } = requireEnv(["DATABASE_URL"], "PostgreSQL database");
  const connectionString = withPoolDefaults(DATABASE_URL);
  const adapter = new PrismaPg(
    {
      connectionString,
      // getWorkspaceData fires ~16 queries in a single Promise.all (plus AppShell
      // snapshot queries). The DATABASE_URL targets Neon's pooled (PgBouncer)
      // endpoint, which multiplexes connections, so a larger pool lets the batch
      // run concurrently safely.
      max: Number(process.env.DATABASE_POOL_MAX || 20),
      connectionTimeoutMillis: Number(process.env.DATABASE_CONNECT_TIMEOUT_MS || 30_000),
      // Recycle idle clients on a moderate cadence so most stale sockets are
      // dropped before reuse; the retry extension handles whatever slips through.
      idleTimeoutMillis: Number(process.env.DATABASE_IDLE_TIMEOUT_MS || 30_000),
      keepAlive: true,
      application_name: process.env.DATABASE_APPLICATION_NAME || "terravyr-app",
    },
    {
      // Idle pg clients can be terminated by Neon between requests. Handle the
      // pool 'error' event so it never surfaces as an unhandled rejection.
      onPoolError: (err: Error) => logTransient(err.message),
    },
  );

  const base = new PrismaClient({
    adapter,
    // Route error/warn through events (not stdout) so transient blips — already
    // recovered by the retry extension — don't spam stderr. Genuine errors still
    // surface via the classifier below.
    log: [
      { emit: "event", level: "error" },
      { emit: "event", level: "warn" },
    ],
    transactionOptions: {
      maxWait: Number(process.env.DATABASE_TRANSACTION_MAX_WAIT_MS || 30_000),
      timeout: Number(process.env.DATABASE_TRANSACTION_TIMEOUT_MS || 60_000),
    },
  });

  base.$on("error", (event: { message: string }) => {
    if (isTransientDatabaseError(event.message)) {
      logTransient(event.message);
      return;
    }
    logger.error({ prisma: event.message }, "Prisma error");
  });
  base.$on("warn", (event: { message: string }) => {
    if (isTransientDatabaseError(event.message)) return;
    logger.warn({ prisma: event.message }, "Prisma warning");
  });

  return base;
}

export function getPrisma() {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export async function requireDatabase() {
  const prisma = getPrisma();
  await prisma.$queryRaw`select 1`;
  return prisma;
}

export async function withDatabaseRetry<T>(
  operation: () => Promise<T>,
  options: { attempts?: number; label?: string } = {},
) {
  return retryTransient(operation, options.attempts ?? 6);
}

function withPoolDefaults(connectionString: string) {
  const url = new URL(connectionString);
  if (!url.searchParams.has("connect_timeout")) url.searchParams.set("connect_timeout", "30");
  return url.toString();
}

export function isTransientDatabaseError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  // Neon cold-start / pooler / transient network signatures.
  return (
    /can'?t reach database server|authentication timed out|timeout exceeded|connection terminated|connection reset|connection closed|connection refused|server has closed the connection|terminating connection|econnreset|econnrefused|etimedout|enotfound|eai_again|socket hang up/i.test(
      message,
    ) || ["P1001", "P1002", "P1017"].includes(code)
  );
}
