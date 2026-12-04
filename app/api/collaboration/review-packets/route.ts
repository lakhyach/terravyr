import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { sha256 } from "@/lib/lifecycle-email";
import { publicRequestUrl } from "@/lib/request-url";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

const reviewPacketSchema = z.object({
  reportId: z.string().min(1),
  audienceRole: z.enum(["buyer", "auditor"]),
  recipientEmail: z.string().trim().email().toLowerCase(),
  title: z.string().trim().min(2).max(120).optional(),
  expiresInDays: z.coerce.number().int().min(1).max(60).default(14),
});

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);

    const prisma = getPrisma();
    const packets = await prisma.reviewPacket.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        reportId: true,
        audienceRole: true,
        recipientEmail: true,
        title: true,
        status: true,
        reviewStatus: true,
        decision: true,
        expiresAt: true,
        viewedAt: true,
        submittedAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      packets: packets.map(formatPacket),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Review packet listing failed." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);

    const parsed = reviewPacketSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Report, audience role, and recipient email are required.", 422);

    const prisma = getPrisma();
    const report = await prisma.report.findFirst({
      where: {
        id: parsed.data.reportId,
        workspaceId: user.workspaceId,
      },
      select: {
        id: true,
        title: true,
      },
    });

    if (!report) return jsonError("Report not found in this workspace.", 404);

    const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
    const tokenHash = await sha256(token);
    const title = parsed.data.title || `${parsed.data.audienceRole} review: ${report.title}`;
    const expiresAt = new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000);

    const packet = await withDatabaseRetry(
      () =>
        prisma.$transaction(async (tx) => {
          const packet = await tx.reviewPacket.create({
            data: {
              workspaceId: user.workspaceId,
              reportId: report.id,
              audienceRole: parsed.data.audienceRole,
              recipientEmail: parsed.data.recipientEmail,
              title,
              tokenHash,
              expiresAt,
              createdById: user.id,
            },
          });

          await tx.auditLog.create({
            data: {
              workspaceId: user.workspaceId,
              userId: user.id,
              action: "review_packet.created",
              entity: "review_packet",
              metadata: {
                target: parsed.data.recipientEmail,
                packetId: packet.id,
                reportId: report.id,
                audienceRole: parsed.data.audienceRole,
              },
            },
          });

          return packet;
        }),
      { label: "review-packet-create" },
    );

    const reviewUrl = publicRequestUrl(request, `/api/public/review-packets/${token}`);

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "review_packet.created",
      payload: {
        packetId: packet.id,
        reportId: report.id,
        recipientEmail: parsed.data.recipientEmail,
        audienceRole: parsed.data.audienceRole,
      },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        reviewPath: reviewUrl.pathname,
        reviewUrl: reviewUrl.toString(),
        packet: formatPacket(packet),
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Review packet creation failed." }, { status: 500 });
  }
}

function formatPacket(packet: {
  id: string;
  reportId: string;
  audienceRole: string;
  recipientEmail: string;
  title: string;
  status: string;
  reviewStatus: string;
  decision: string | null;
  expiresAt: Date;
  viewedAt: Date | null;
  submittedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: packet.id,
    reportId: packet.reportId,
    audienceRole: packet.audienceRole,
    recipientEmail: packet.recipientEmail,
    title: packet.title,
    status: packet.status,
    reviewStatus: packet.reviewStatus,
    decision: packet.decision,
    expiresAt: packet.expiresAt.toISOString(),
    viewedAt: packet.viewedAt?.toISOString() || null,
    submittedAt: packet.submittedAt?.toISOString() || null,
    createdAt: packet.createdAt.toISOString(),
  };
}
