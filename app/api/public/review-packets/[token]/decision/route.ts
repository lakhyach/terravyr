import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { sha256 } from "@/lib/lifecycle-email";
import { publishRealtime } from "@/lib/realtime";

type RouteContext = {
  params: Promise<{ token: string }>;
};

const decisionSchema = z.object({
  decision: z.enum(["approved", "approved_with_notes", "changes_requested", "rejected"]),
  notes: z.string().trim().max(2000).optional(),
});

class ReviewPacketAlreadyDecidedError extends Error {
  constructor() {
    super("Review packet has already received a decision.");
    this.name = "ReviewPacketAlreadyDecidedError";
  }
}

export const runtime = "nodejs";

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const parsed = decisionSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("A valid decision is required.", 422);

    const prisma = getPrisma();
    const tokenHash = await sha256(token);
    const packet = await prisma.reviewPacket.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        workspaceId: true,
        reportId: true,
        status: true,
        expiresAt: true,
        recipientEmail: true,
        audienceRole: true,
      },
    });

    if (!packet || packet.status !== "active" || packet.expiresAt < new Date()) {
      return jsonError("Review packet link is invalid or expired.", 404);
    }

    const updated = await withDatabaseRetry(
      () =>
        prisma.$transaction(async (tx) => {
          const claimed = await tx.reviewPacket.updateMany({
            where: {
              id: packet.id,
              status: "active",
              reviewStatus: "pending",
              expiresAt: { gt: new Date() },
            },
            data: {
              reviewStatus: "submitted",
              decision: parsed.data.decision,
              notes: parsed.data.notes || null,
              submittedAt: new Date(),
              lastAccessedAt: new Date(),
            },
          });
          if (claimed.count !== 1) throw new ReviewPacketAlreadyDecidedError();

          const updated = await tx.reviewPacket.findUniqueOrThrow({ where: { id: packet.id } });

          await tx.reviewPacketEvent.create({
            data: {
              packetId: packet.id,
              action: `decision.${parsed.data.decision}`,
              actor: packet.recipientEmail,
              metadata: { decision: parsed.data.decision, notes: parsed.data.notes ?? null },
            },
          });

          await tx.auditLog.create({
            data: {
              workspaceId: packet.workspaceId,
              action: "review_packet.decision_submitted",
              entity: "review_packet",
              metadata: {
                target: packet.recipientEmail,
                packetId: packet.id,
                reportId: packet.reportId,
                audienceRole: packet.audienceRole,
                decision: parsed.data.decision,
              },
            },
          });

          return updated;
        }),
      { label: "review-packet-decision" },
    );

    await publishRealtime({
      workspaceId: packet.workspaceId,
      type:
        parsed.data.decision === "rejected" || parsed.data.decision === "changes_requested"
          ? "review_packet.rejected"
          : "review_packet.approved",
      payload: {
        packetId: packet.id,
        reportId: packet.reportId,
        decision: parsed.data.decision,
        recipientEmail: packet.recipientEmail,
      },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({
      packet: {
        id: updated.id,
        reviewStatus: updated.reviewStatus,
        decision: updated.decision,
        submittedAt: updated.submittedAt?.toISOString() || null,
      },
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof ReviewPacketAlreadyDecidedError) return jsonError(error.message, 409);
    console.error(error);
    return NextResponse.json({ error: "Review decision failed." }, { status: 500 });
  }
}
