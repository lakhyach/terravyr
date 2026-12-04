import { Queue } from "bullmq";
import IORedis, { type RedisOptions } from "ioredis";
import { requireEnv } from "@/lib/env";

const globalForQueues = globalThis as unknown as {
  redis?: IORedis;
  aiQueue?: Queue;
  shutdownRegistered?: boolean;
};

export function getRedisConnection() {
  if (globalForQueues.redis) return globalForQueues.redis;
  const { REDIS_URL } = requireEnv(["REDIS_URL"], "Redis queue and rate limit store");
  const connection = new IORedis({
    ...redisOptionsFromUrl(REDIS_URL),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    connectTimeout: 10000,
    keepAlive: 10000,
    lazyConnect: false,
    retryStrategy: (times) => Math.min(times * 500, 5000),
  });
  connection.on("error", () => undefined);

  globalForQueues.redis = connection;
  registerQueueShutdown();

  return connection;
}

function redisOptionsFromUrl(value: string): RedisOptions {
  const url = new URL(value);
  if (!["redis:", "rediss:"].includes(url.protocol)) {
    throw new Error("REDIS_URL must start with redis:// or rediss://.");
  }

  const db = url.pathname && url.pathname !== "/" ? Number(url.pathname.slice(1)) : undefined;
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: Number.isFinite(db) ? db : undefined,
    tls: url.protocol === "rediss:" ? {} : undefined,
  };
}

export function getAiQueue() {
  if (globalForQueues.aiQueue) return globalForQueues.aiQueue;
  const queue = new Queue("terravyr-ai", {
    connection: getRedisConnection(),
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 5000,
      },
      removeOnComplete: 500,
      removeOnFail: 1000,
    },
  });

  globalForQueues.aiQueue = queue;
  registerQueueShutdown();

  return queue;
}

function registerQueueShutdown() {
  if (globalForQueues.shutdownRegistered) return;
  globalForQueues.shutdownRegistered = true;

  const shutdown = async () => {
    await globalForQueues.aiQueue?.close().catch(() => undefined);
    await globalForQueues.redis?.quit().catch(() => undefined);
  };

  process.once("SIGTERM", () => void shutdown());
  process.once("SIGINT", () => void shutdown());
}
