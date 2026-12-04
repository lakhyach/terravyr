import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export const runtime = "nodejs";

const commentSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  decision: z.enum(["approved", "approved_with_notes", "changes_requested", "rejected"]).optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);
    const { id } = await context.params;
    const prisma = getPrisma();
    const packet = await prisma.reviewPacket.findFirst({
      where: { id, workspaceId: user.workspaceId },
      select: { id: true },
    });
    if (!packet) return jsonError("Review packet not found.", 404);

    const [comments, events] = await Promise.all([
      prisma.reviewPacketComment.findMany({ where: { packetId: id }, orderBy: { createdAt: "asc" } }),
      prisma.reviewPacketEvent.findMany({ where: { packetId: id }, orderBy: { createdAt: "asc" } }),
    ]);
    return NextResponse.json({
      comments: comments.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
      events: events.map((e) => ({ ...e, createdAt: e.createdAt.toISOString() })),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Comment listing failed." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);
    const { id } = await context.params;
    const parsed = commentSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Comment body is required.", 422);
    const prisma = getPrisma();
    const packet = await prisma.reviewPacket.findFirst({
      where: { id, workspaceId: user.workspaceId },
      select: { id: true, title: true },
    });
    if (!packet) return jsonError("Review packet not found.", 404);

    const result = await withDatabaseRetry(() =>
      prisma.$transaction(async (tx) => {
        const comment = await tx.reviewPacketComment.create({
          data: {
            packetId: id,
            authorEmail: user.email,
            authorName: user.name,
            body: parsed.data.body,
            decision: parsed.data.decision,
          },
        });
        await tx.reviewPacketEvent.create({
          data: {
            packetId: id,
            action: parsed.data.decision ? `comment.${parsed.data.decision}` : "comment.added",
            actor: user.email,
            metadata: { commentId: comment.id },
          },
        });
        return comment;
      }),
    { label: "review-comment-add" });

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "review_packet.comment_added",
      payload: { packetId: id, commentId: result.id, decision: parsed.data.decision ?? null },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ comment: { ...result, createdAt: result.createdAt.toISOString() } }, { status: 201 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Comment creation failed." }, { status: 500 });
  }
}