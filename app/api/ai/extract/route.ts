import { NextRequest, NextResponse } from "next/server";
import type { EvidenceDocument, Prisma } from "@prisma/client";
import { AiProviderError, extractEvidence, extractionPromptVersion, routeLabel } from "@/lib/ai";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlements, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { enqueueWebhookEvent } from "@/lib/webhooks";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) {
      return NextResponse.json({ error: "Analyst access is required to extract evidence." }, { status: 403 });
    }
    await enforceRateLimit(`ai:extract:${user.workspaceId}`, 10, 60);
    const body = await request.json();
    const text = String(body.text || "");

    if (text.trim().length < 12) {
      return NextResponse.json(
        { error: "Provide at least a few sentences of supplier evidence." },
        { status: 400 },
      );
    }

    const aiCredits = Math.max(1, Math.ceil(text.length / 1000));
    await assertEntitlements(user.workspaceId, [
      { feature: "ai_credit", increment: aiCredits },
      { feature: "ai_job" },
      { feature: "document" },
    ]);

    const startedAt = Date.now();
    const { extraction, route } = await extractEvidence(text);
    const prisma = getPrisma();
    const inputHash = await sha256(text);
    const supplier = await prisma.supplier.findFirst({
      where: {
        workspaceId: user.workspaceId,
        name: { equals: extraction.supplier, mode: "insensitive" },
      },
      select: { id: true, name: true },
    });
    const status = extraction.missingEvidence.length ? "NEEDS_REVIEW" : "EXTRACTED";

    const jobId = crypto.randomUUID();
    const documentId = crypto.randomUUID();
    const documentTitle = `${extraction.documentType} · ${extraction.supplier}`;
    const documentConfidence = Math.round(extraction.confidence);
    const operations: Prisma.PrismaPromise<unknown>[] = [
      prisma.aiJob.create({
        data: {
          id: jobId,
          workspaceId: user.workspaceId,
          type: "evidence_extraction",
          status: "completed",
          modelRoute: routeLabel(route),
          promptVersion: extractionPromptVersion,
          inputHash,
          confidence: Math.round(extraction.confidence),
          costCents: 0,
          result: extraction,
        },
      }),
      prisma.evidenceDocument.create({
        data: {
          id: documentId,
          workspaceId: user.workspaceId,
          supplierId: supplier?.id,
          title: documentTitle,
          type: extraction.documentType,
          rawText: text,
          status,
          confidence: documentConfidence,
          extraction,
        },
      }),
      prisma.evidenceVersion.create({
        data: {
          documentId,
          version: 1,
          checksum: inputHash,
          notes: `Created from AI job ${jobId} in ${Date.now() - startedAt}ms`,
        },
      }),
      ...(supplier
        ? [
            prisma.supplier.update({
              where: { id: supplier.id },
              data: {
                status: extraction.missingEvidence.length ? "REVIEW_NEEDED" : "EVIDENCE_READY",
                evidencePct: Math.max(
                  extraction.missingEvidence.length ? 60 : 90,
                  Math.min(100, Math.round(extraction.confidence)),
                ),
              },
            }),
          ]
        : []),
      prisma.usageEvent.createMany({
        data: [
          {
            workspaceId: user.workspaceId,
            category: "ai_credit",
            units: aiCredits,
            metadata: { model: route.model, provider: route.provider, promptVersion: extractionPromptVersion },
          },
          {
            workspaceId: user.workspaceId,
            category: "storage_gb",
            units: 0,
            metadata: { documentId },
          },
        ],
      }),
      prisma.notification.create({
        data: {
          workspaceId: user.workspaceId,
          title: "Evidence extraction completed",
          body: `${documentTitle} finished with ${documentConfidence}% confidence.`,
        },
      }),
      prisma.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "ai.extraction.completed",
          entity: "evidence_document",
          metadata: {
            target: documentTitle,
            documentId,
            model: route.model,
            provider: route.provider,
            promptVersion: extractionPromptVersion,
          },
        },
      }),
    ];

    const document = await withDatabaseRetry(async () => {
      const results = await prisma.$transaction(operations);
      return results[1] as EvidenceDocument;
    },
      { label: "ai-extraction-persist" },
    );

    await enqueueWebhookEvent({
      workspaceId: user.workspaceId,
      eventType: "evidence.extracted",
      payload: {
        documentId: document.id,
        title: document.title,
        confidence: document.confidence,
        status: document.status,
      },
    });

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "ai.job.completed",
      payload: {
        jobId,
        documentId: document.id,
        title: document.title,
        confidence: document.confidence,
        status: document.status,
        model: route.model,
        provider: route.provider,
      },
      occurredAt: new Date().toISOString(),
    });

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "evidence.extracted",
      payload: { documentId: document.id, title: document.title, confidence: document.confidence, status: document.status },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ ...extraction, documentId: document.id, provider: route.provider, model: route.model });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    if (error instanceof RateLimitError) return NextResponse.json({ error: "Too many AI requests. Please slow down." }, { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } });
    if (error instanceof AiProviderError) {
      return NextResponse.json(
        {
          error: error.message,
          providerCode: error.providerCode,
          providerStatus: error.providerStatus,
        },
        { status: error.statusCode },
      );
    }
    // Prisma P2002: duplicate unique constraint (same input hash already extracted)
    if (
      error instanceof Error &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "This evidence text has already been extracted. Modify the text to extract a new version." },
        { status: 409 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Evidence extraction failed." }, { status: 500 });
  }
}

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
