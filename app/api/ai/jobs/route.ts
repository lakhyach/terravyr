import { NextRequest, NextResponse } from "next/server";
import { extractionModel, extractionPromptVersion } from "@/lib/ai";
import { getPrisma, isTransientDatabaseError, withDatabaseRetry } from "@/lib/db";
import { assertEntitlements, EntitlementError, meterUsage } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { getAiQueue } from "@/lib/queue";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    await enforceRateLimit(`ai:jobs:${user.workspaceId}`, 20, 60);
    const { text = "" } = await request.json();
    const input = String(text);

    if (input.trim().length < 12) {
      return jsonError("Provide at least a few sentences of supplier evidence.", 422);
    }

    const prisma = getPrisma();
    const inputHash = await sha256(input);
    const type = "evidence_extraction";
    const existingJob = await withDatabaseRetry(() =>
      prisma.aiJob.findUnique({
        where: {
          workspaceId_type_inputHash_promptVersion: {
            workspaceId: user.workspaceId,
            type,
            inputHash,
            promptVersion: extractionPromptVersion,
          },
        },
      }),
    );

    if (existingJob?.status && existingJob.status !== "queue_failed") {
      return NextResponse.json({
        job: jobResponse(existingJob),
        deduped: true,
      });
    }

    const aiCredits = Math.max(1, Math.ceil(input.length / 1000));
    await assertEntitlements(user.workspaceId, [
      { feature: "ai_credit", increment: aiCredits },
      { feature: "ai_job" },
      { feature: "document" },
    ]);

    const aiJob = await withDatabaseRetry(() =>
      prisma.aiJob.upsert({
        where: {
          workspaceId_type_inputHash_promptVersion: {
            workspaceId: user.workspaceId,
            type,
            inputHash,
            promptVersion: extractionPromptVersion,
          },
        },
        create: {
          workspaceId: user.workspaceId,
          type,
          status: "queued",
          modelRoute: `openai:${extractionModel}`,
          promptVersion: extractionPromptVersion,
          inputHash,
        },
        update: {
          status: "queued",
          retryCount: 0,
          result: undefined,
        },
      }),
    );

    try {
      const queue = getAiQueue();
      await withQueueRetry(() =>
        queue.add(
          "evidence-extraction",
          {
            aiJobId: aiJob.id,
            workspaceId: user.workspaceId,
            userId: user.id,
            text: input,
          },
          { jobId: aiJob.id },
        ),
      );
    } catch (error) {
      await withDatabaseRetry(
        () =>
          prisma.aiJob.update({
            where: { id: aiJob.id },
            data: {
              status: "queue_failed",
              result: {
                error: error instanceof Error ? error.message : "Redis queue unavailable",
              },
            },
          }),
        { attempts: 3 },
      ).catch((updateError) => console.error("AI queue failure status update failed", updateError));
      console.error(error);
      return NextResponse.json(
        {
          error: "AI job queue is temporarily unavailable.",
          providerCode: "redis_unavailable",
        },
        { status: 503 },
      );
    }

    await meterUsage(user.workspaceId, "ai_credit", aiCredits, {
      model: extractionModel,
      promptVersion: extractionPromptVersion,
      feature: "async_ai_job",
      aiJobId: aiJob.id,
    });

    prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "ai.job.queued",
        entity: "ai_job",
        metadata: {
          target: aiJob.id,
          model: extractionModel,
          promptVersion: extractionPromptVersion,
        },
      },
    }).catch((error) => console.error("AI audit log failed", error));

    return NextResponse.json({
      job: jobResponse(aiJob),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    if (error instanceof RateLimitError) return NextResponse.json({ error: "Too many AI job requests." }, { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } });
    if (isTransientDatabaseError(error)) {
      return NextResponse.json(
        {
          error: "Database is temporarily unavailable.",
          providerCode: "database_unavailable",
        },
        { status: 503 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "AI job queueing failed." }, { status: 500 });
  }
}

function jobResponse(aiJob: {
  id: string;
  type: string;
  modelRoute: string;
  promptVersion: string;
  status: string;
  confidence: number | null;
  costCents: number;
}) {
  return {
    id: aiJob.id,
    type: aiJob.type === "evidence_extraction" ? "Evidence extraction" : aiJob.type,
    model: aiJob.modelRoute,
    promptVersion: aiJob.promptVersion,
    status: aiJob.status,
    confidence: aiJob.confidence || 0,
    cost: `$${(aiJob.costCents / 100).toFixed(2)}`,
    duration: aiJob.status === "queued" ? "queued" : "existing",
  };
}

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function withQueueRetry<T>(operation: () => Promise<T>) {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === 3) break;
      await new Promise((resolve) => setTimeout(resolve, 750 * attempt));
    }
  }

  throw lastError;
}
