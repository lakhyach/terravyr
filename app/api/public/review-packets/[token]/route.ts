import { NextRequest, NextResponse } from "next/server";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { sha256 } from "@/lib/lifecycle-email";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export const runtime = "nodejs";

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const packet = await findActivePacket(token);

    if (!packet) return jsonError("Review packet link is invalid or expired.", 404);

    const prisma = getPrisma();
    const now = new Date();
    await withDatabaseRetry(
      () =>
        prisma.reviewPacket.update({
          where: { id: packet.id },
          data: {
            viewedAt: packet.viewedAt || now,
            lastAccessedAt: now,
          },
        }),
      { label: "review-packet-view" },
    );

    return NextResponse.json({
      packet: {
        id: packet.id,
        title: packet.title,
        audienceRole: packet.audienceRole,
        recipientEmail: packet.recipientEmail,
        reviewStatus: packet.reviewStatus,
        expiresAt: packet.expiresAt.toISOString(),
      },
      reportId: packet.reportId,
      report: {
        id: packet.report.id,
        title: packet.report.title,
        type: packet.report.type,
        status: packet.report.status,
        payload: packet.report.payload,
        createdAt: packet.report.createdAt.toISOString(),
      },
      // A public packet is scoped to its report. Do not attach the live
      // workspace snapshot here: that would expose unrelated suppliers,
      // plots, evidence, activity, and internal actor/IP metadata.
      reportPayload: packet.report.payload,
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Review packet request failed." }, { status: 500 });
  }
}

async function findActivePacket(token: string) {
  const prisma = getPrisma();
  const tokenHash = await sha256(token);

  return prisma.reviewPacket.findUnique({
    where: { tokenHash },
    include: {
      report: true,
    },
  }).then((packet) => {
    if (!packet || packet.status !== "active" || packet.expiresAt < new Date()) return null;
    return packet;
  });
}
