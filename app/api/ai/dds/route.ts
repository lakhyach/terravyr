/**
 * AI DDS Generator API
 * POST /api/ai/dds
 *
 * Generates an AI-drafted Due Diligence Statement for one or more suppliers.
 * The generated DDS is stored as a DdsRecord for human review before submission.
 *
 * Credit cost: 50 credits per DDS
 */

import { NextRequest, NextResponse } from "next/server";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { getPrisma } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { buildDdsGeneratorPrompt, buildDeterministicDdsDraft } from "@/lib/ai-copilot";
import { chatWithFailover } from "@/lib/ai-chat";
import { jsonError } from "@/lib/http";
import { logger } from "@/lib/logger";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { entitlementJson } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);
    await enforceRateLimit(`dds-gen:${user.workspaceId}`, 5, 60); // 5 per minute
    await assertEntitlement(user.workspaceId, "ai_credit", 50);

    const body = await request.json().catch(() => ({})) as {
      supplierId: string;
      includeNarrative?: boolean;
    };

    if (!body.supplierId) {
      return jsonError("supplierId is required", 422);
    }

    const prisma = getPrisma();

    // Load supplier
    const supplier = await prisma.supplier.findFirst({
      where: { id: body.supplierId, workspaceId: user.workspaceId },
    });

    if (!supplier) {
      return jsonError("Supplier not found", 404);
    }

    // Load related data separately to avoid Prisma type narrowing issues
    const [supplierPlots, supplierDocs] = await Promise.all([
      prisma.plot.findMany({
        where: { supplierId: supplier.id },
        select: { id: true, latitude: true, longitude: true, crop: true, hectares: true, gfwRiskScore: true },
      }),
      prisma.evidenceDocument.findMany({
        where: {
          supplierId: supplier.id,
          status: { notIn: ["REJECTED"] },
        },
        select: { id: true, type: true, title: true, status: true, confidence: true, expiresAt: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    // Build evidence summary for the prompt
    const evidenceCount = supplierDocs.length;
    const evidencePct = supplier.evidencePct ?? 0;
    const evidenceSummary = supplierDocs
      .map((d) => `- ${d.type}: "${d.title ?? d.id}" (${d.status}, confidence: ${d.confidence ?? "N/A"}%)`)
      .join("\n") || "No evidence documents uploaded.";

    const prompt = buildDdsGeneratorPrompt(
      {
        name: supplier.name,
        country: supplier.country,
        commodity: supplier.commodity,
        evidence: evidencePct,
        plots: supplierPlots.length,
      },
      evidenceSummary,
    );

    // Determine risk level based on supplier data (deterministic).
    const riskLevel =
      (supplier.evidencePct ?? 0) >= 80 && supplierPlots.length > 0
        ? "negligible"
        : (supplier.evidencePct ?? 0) >= 50
          ? "standard"
          : "high";

    // Generate the draft through the Groq-first provider pipeline (OpenAI only if
    // explicitly ordered); if every provider is unavailable, fall back to a
    // deterministic, grounded draft so the endpoint never returns a static error.
    let draftText: string;
    let aiGenerated: boolean;
    try {
      const { content } = await chatWithFailover("briefing", [
        { role: "system", content: prompt },
        { role: "user", content: `Generate the EUDR Due Diligence Statement for ${supplier.name} (${supplier.commodity}, ${supplier.country}).` },
      ]);
      draftText = content.trim() || buildDeterministicDdsDraft({ name: supplier.name, country: supplier.country, commodity: supplier.commodity, evidence: evidencePct, plots: supplierPlots.length }, evidenceSummary, riskLevel);
      aiGenerated = Boolean(content.trim());
    } catch {
      draftText = buildDeterministicDdsDraft({ name: supplier.name, country: supplier.country, commodity: supplier.commodity, evidence: evidencePct, plots: supplierPlots.length }, evidenceSummary, riskLevel);
      aiGenerated = false;
    }

    // Store the DDS record
    const ddsRecord = await prisma.ddsRecord.create({
      data: {
        workspaceId: user.workspaceId,
        supplierId: supplier.id,
        commodity: supplier.commodity,
        countryOfOrigin: supplier.country,
        periodFrom: new Date(new Date().getFullYear(), 0, 1), // Jan 1 of current year
        periodTo: new Date(),
        riskLevel,
        aiGenerated,
        aiSummary: draftText,
        status: "draft",
        createdBy: user.id,
        supplierIds: [supplier.id],
      },
    });

    // Record AI usage event
    await prisma.usageEvent.create({
      data: {
        workspaceId: user.workspaceId,
        category: "ai_dds_generation",
        units: 50,
        metadata: { supplierId: supplier.id, ddsId: ddsRecord.id },
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "dds.generated",
        entity: `supplier:${supplier.id}`,
        metadata: { ddsId: ddsRecord.id, riskLevel },
      },
    });

    return NextResponse.json({
      ddsId: ddsRecord.id,
      supplierName: supplier.name,
      riskLevel,
      draftText,
      evidenceCount,
      plotCount: supplierPlots.length,
      status: "draft",
      message: "DDS draft generated successfully. Review and approve before TRACES submission.",
    });
  } catch (err) {
    if (err instanceof EntitlementError) return entitlementJson(err);
    logger.error({ err }, "DDS generation failed");
    return NextResponse.json({ error: "DDS generation failed" }, { status: 500 });
  }
}
