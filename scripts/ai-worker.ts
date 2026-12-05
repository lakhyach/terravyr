import "./load-runtime-env";
import { Worker } from "bullmq";
import { logger } from "../lib/logger";
import { getPrisma } from "../lib/db";
import { getRedisConnection } from "../lib/queue";
import { processAiJob, type AiJobPayload } from "../lib/process-ai-job";

const worker = new Worker(
  "terravyr-ai",
  async (job) => {
    const payload = job.data as AiJobPayload;
    const result = await processAiJob(payload);
    if (!result) {
      logger.warn({ jobId: job.id, aiJobId: payload.aiJobId }, "Discarding queued AI job with no database record");
    }
  },
  {
    connection: getRedisConnection(),
    concurrency: Number(process.env.AI_WORKER_CONCURRENCY || 2),
  },
);

worker.on("failed", async (job, error) => {
  if (!job) return;
  const prisma = getPrisma();
  const maxAttempts = Number(job.opts.attempts || 1);
  const exhausted = job.attemptsMade >= maxAttempts;
  const updated = await prisma.aiJob.updateMany({
    where: { id: String(job.data.aiJobId) },
    data: {
      status: exhausted ? "failed" : "retrying",
      retryCount: job.attemptsMade,
      result: { error: error.message, exhausted },
    },
  });
  if (!updated.count) {
    logger.warn({ jobId: job.id, aiJobId: job.data.aiJobId }, "Failed AI queue job had no database record");
  }
});

worker.on("error", (error) => logger.error({ error }, "AI worker error"));
worker.on("completed", (job) => logger.info({ jobId: job.id, aiJobId: job.data.aiJobId }, "AI job completed"));

async function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down AI worker");
  await worker.close();
  await getPrisma().$disconnect();
  await getRedisConnection().quit();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

console.log("Terravyr AI worker started.");
