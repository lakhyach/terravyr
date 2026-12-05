import { extractEvidence, extractionPromptVersion, routeLabel } from "@/lib/ai";
import { getPrisma } from "@/lib/db";
import { enqueueWebhookEvent } from "@/lib/webhooks";

export type AiJobPayload = {
  aiJobId: string;
  workspaceId: string;
  userId: string;
  text: string;
};

/** Runs the same durable database workflow from BullMQ workers or Vercel's
 * post-response task runner when Redis is not configured. */
export async function processAiJob(
  { aiJobId, workspaceId, userId, text }: AiJobPayload,
  options: { markFailed?: boolean } = {},
) {
  const prisma = getPrisma();
  const claimed = await prisma.aiJob.updateMany({
    where: { id: aiJobId, status: { in: ["queued", "retrying"] } },
    data: { status: "running" },
  });
  if (!claimed.count) return null;

  const startedAt = Date.now();
  try {
    const { extraction, route } = await extractEvidence(text);
    const supplier = await prisma.supplier.findFirst({
      where: { workspaceId, name: { equals: extraction.supplier, mode: "insensitive" } },
      select: { id: true },
    });
    const inputHash = await sha256(text);

    const document = await prisma.$transaction(async (tx) => {
      const completed = await tx.aiJob.updateMany({
        where: { id: aiJobId, status: "running" },
        data: {
          status: "completed",
          modelRoute: routeLabel(route),
          promptVersion: extractionPromptVersion,
          confidence: Math.round(extraction.confidence),
          result: extraction,
        },
      });
      if (!completed.count) return null;

      const created = await tx.evidenceDocument.create({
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
          documentId: created.id,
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
            documentId: created.id,
            model: route.model,
            provider: route.provider,
            promptVersion: extractionPromptVersion,
          },
        },
      });
      return created;
    }, { maxWait: 15_000, timeout: 15_000 });

    if (!document) return null;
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
    return document;
  } catch (error) {
    if (options.markFailed) {
      await prisma.aiJob.updateMany({
        where: { id: aiJobId, status: "running" },
        data: {
          status: "failed",
          retryCount: { increment: 1 },
          result: { error: error instanceof Error ? error.message.slice(0, 500) : "AI processing failed" },
        },
      }).catch(() => undefined);
    }
    throw error;
  }
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
