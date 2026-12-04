/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { buildDDSPayload, submitDDSToTracesNt, isTracesNtLiveEnabled } from "@/lib/traces-nt";
import { generateDDSNarrative } from "@/lib/ai-dds";
import { getPrisma } from "@/lib/db";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { invalidateWorkspaceDataCache } from "@/lib/workspace-data";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/dds/submit
 * Generates DDS narrative, builds TRACES NT payload, submits, and records result.
 */
export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasWorkspaceRole(user, ["analyst"])) {
    return NextResponse.json({ error: "Analyst access is required to prepare a DDS." }, { status: 403 });
  }

  try {
    await enforceRateLimit(`dds-submit:${user.workspaceId}`, 5, 3600);
  } catch (e) {
    if (e instanceof RateLimitError) return NextResponse.json({ error: "Rate limit: max 5 submissions per hour" }, { status: 429 });
    throw e;
  }

  const prisma = getPrisma();

  let body: { skipSubmission?: boolean; reportingPeriodStart?: string; reportingPeriodEnd?: string } = {};
  try {
    body = await req.json();
  } catch {
    // Body is optional
  }

  const data = await getWorkspaceData(user.workspaceId);

  // Check minimum readiness (warn but don't block)
  const warnings: string[] = [];
  if (data.metrics.workspaceReadiness < 80) {
    warnings.push(`Evidence readiness is ${data.metrics.workspaceReadiness}% — minimum 80% recommended for EUDR compliance.`);
  }

  // Generate AI narrative
  const narrative = await generateDDSNarrative(data);

  // Build submission payload
  const payload = buildDDSPayload(data, {
    reportingPeriodStart: body.reportingPeriodStart,
    reportingPeriodEnd: body.reportingPeriodEnd,
  });
  payload.declarationText = narrative.certificationStatement;

  // Submit to TRACES NT — draft-only when not configured (never mock filing)
  let tracesResult;
  if (!body.skipSubmission && isTracesNtLiveEnabled()) {
    if (!hasWorkspaceRole(user, ["admin"])) {
      return NextResponse.json({ error: "Admin access is required for live TRACES NT submission." }, { status: 403 });
    }
    tracesResult = await submitDDSToTracesNt(payload);
  } else {
    tracesResult = { draft: true, traceRef: null, referenceNumber: null, status: "draft" as const };
  }
  const isDraft = tracesResult.draft === true || !isTracesNtLiveEnabled();

  // Persist to audit log — distinguishes draft generation from regulatory filing
  await prisma.auditLog.create({
    data: {
      workspaceId: user.workspaceId,
      action: isDraft ? "dds.draft_generated" : "dds.submitted",
      entity: "workspace",
      metadata: {
        draft: isDraft,
        traceRef: (tracesResult as any).traceRef ?? (tracesResult as any).referenceNumber ?? null,
        referenceNumber: (tracesResult as any).referenceNumber ?? null,
        status: tracesResult.status,
        readiness: data.metrics.workspaceReadiness,
        submittedBy: user.id,
        tracesNtConfigured: isTracesNtLiveEnabled(),
        skipSubmission: body.skipSubmission ?? false,
      },
    },
  });

  await invalidateWorkspaceDataCache(user.workspaceId);

  return NextResponse.json({
    success: true,
    draft: isDraft,
    traceRef: (tracesResult as any).traceRef ?? null,
    referenceNumber: (tracesResult as any).referenceNumber ?? null,
    status: tracesResult.status,
    narrative: {
      overallStatement: narrative.overallStatement,
      keyFindings: narrative.keyFindings,
      certificationStatement: narrative.certificationStatement,
    },
    warnings,
    tracesNtConfigured: isTracesNtLiveEnabled(),
    receiptUrl: isDraft ? null : (tracesResult as any).receiptUrl ?? null,
    draftMessage: isDraft ? "DRAFT ONLY \u2014 NOT SUBMITTED TO TRACES NT" : null,
  });
}

/**
 * GET /api/dds/submit
 * Returns DDS readiness status and TRACES NT configuration state.
 */
export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const data = await getWorkspaceData(user.workspaceId);

  return NextResponse.json({
    ready: data.metrics.workspaceReadiness >= 80,
    readiness: data.metrics.workspaceReadiness,
    tracesNtConfigured: isTracesNtLiveEnabled(),
    liveSubmissionEnabled: isTracesNtLiveEnabled() && data.metrics.workspaceReadiness >= 80,
    supplierCount: data.suppliers.length,
    plotCount: data.plots.length,
    documentCount: data.documents.length,
    reportCount: data.reports.length,
  });
}
