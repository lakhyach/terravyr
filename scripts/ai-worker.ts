import "./load-runtime-env";
import { Worker } from "bullmq";
import { logger } from "../lib/logger";
import { extractEvidence, extractionPromptVersion, routeLabel } from "../lib/ai";
import { getPrisma } from "../lib/db";
import { getRedisConnection } from "../lib/queue";
import { enqueueWebhookEvent } from "../lib/webhooks";

const worker = new Worker(
  "terravyr-ai",
  async (job) => {
    const { aiJobId, workspaceId, userId, text } = job.data as {
      aiJobId: string;
      workspaceId: string;
      userId: string;
      text: string;
    };
    const prisma = getPrisma();
    const claimed = await prisma.aiJob.updateMany({
      where: { id: aiJobId },
      data: { status: "running" },
    });
    if (!claimed.count) {
      logger.warn({ jobId: job.id, aiJobId }, "Discarding queued AI job with no database record");
      return;
    }

    const startedAt = Date.now();
    const { extraction, route } = await extractEvidence(text);
    const supplier = await prisma.supplier.findFirst({
      where: {
        workspaceId,
        name: { equals: extraction.supplier, mode: "insensitive" },
      },
      select: { id: true, name: true },
    });
    const inputHash = await sha256(text);

    const document = await prisma.$transaction(
      async (tx) => {
        const completed = await tx.aiJob.updateMany({
          where: { id: aiJobId },
          data: {
            status: "completed",
            modelRoute: routeLabel(route),
            promptVersion: extractionPromptVersion,
            confidence: Math.round(extraction.confidence),
            result: extraction,
          },
        });
        if (!completed.count) {
          logger.warn({ jobId: job.id, aiJobId }, "Skipping completed AI job because database record disappeared");
          return null;
        }

        const document = await tx.evidenceDocument.create({
          data: {
            workspaceId,
            supplierId: supplier?.id,
            title: `${extraction.documentType} · ${extraction.supplier}`,
            type: extraction.documentType,
            rawText: text,
            status: extraction.missingEvidence.length ? "NEEDS_REVIEW" : "EXTRACTED",
            confidence: Math.round(extraction.confidence),
            extraction,
          },
        });

        await tx.evidenceVersion.create({
          data: {
            documentId: document.id,
            version: 1,
            checksum: inputHash,
            notes: `Created by background AI worker in ${Date.now() - startedAt}ms`,
          },
        });

        if (supplier) {
          await tx.supplier.update({
            where: { id: supplier.id },
            data: {
              status: extraction.missingEvidence.length ? "REVIEW_NEEDED" : "EVIDENCE_READY",
              evidencePct: Math.max(
                extraction.missingEvidence.length ? 60 : 90,
                Math.min(100, Math.round(extraction.confidence)),
              ),
            },
          });
        }

        await tx.auditLog.create({
          data: {
            workspaceId,
            userId,
            action: "ai.job.completed",
            entity: "ai_job",
            metadata: {
              target: aiJobId,
              documentId: document.id,
              model: route.model,
              provider: route.provider,
              promptVersion: extractionPromptVersion,
            },
          },
        });

        return document;
      },
      { maxWait: 15_000, timeout: 15_000 },
    );

    if (!document) return;

    await enqueueWebhookEvent({
      workspaceId,
      eventType: "evidence.extracted",
      payload: {
        documentId: document.id,
        title: document.title,
        confidence: document.confidence,
        status: document.status,
      },
    });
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
      result: {
        error: error.message,
        exhausted,
      },
    },
  });
  if (!updated.count) {
    logger.warn({ jobId: job.id, aiJobId: job.data.aiJobId }, "Failed AI queue job had no database record");
  }
});

worker.on("error", (error) => {
  logger.error({ error }, "AI worker error");
});

worker.on("completed", (job) => {
  logger.info({ jobId: job.id, aiJobId: job.data.aiJobId }, "AI job completed");
});

async function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down AI worker");
  await worker.close();
  await getPrisma().$disconnect();
  await getRedisConnection().quit();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

console.log("Terravyr AI worker started.");
