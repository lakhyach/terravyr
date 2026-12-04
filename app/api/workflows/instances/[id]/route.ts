/**
 * Workflow Instance Detail API
 * GET /api/workflows/instances/[id] — Get instance detail
 * POST /api/workflows/instances/[id]/advance — Approve/reject current step
 * DELETE /api/workflows/instances/[id] — Cancel instance
 */

import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

// ── GET: Workflow instance detail ─────────────────────────────────────────

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const prisma = getPrisma();

    const instance = await prisma.workflowInstance.findFirst({
      where: { id, workspaceId: user.workspaceId },
      include: {
        template: true,
        steps: { orderBy: { stepIndex: "asc" } },
      },
    });

    if (!instance) {
      return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
    }

    return NextResponse.json({ instance });
  } catch (err) {
    logger.error({ err }, "Failed to get workflow instance");
    return NextResponse.json({ error: "Failed to get workflow" }, { status: 500 });
  }
}

// ── PATCH: Advance workflow (approve/reject/comment) ──────────────────────

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const prisma = getPrisma();

    const body = await req.json() as {
      action: "approve" | "reject" | "comment";
      comments?: string;
    };

    if (!body.action) {
      return NextResponse.json({ error: "action required: approve | reject | comment" }, { status: 400 });
    }

    const instance = await prisma.workflowInstance.findFirst({
      where: { id, workspaceId: user.workspaceId, status: "active" },
      include: {
        steps: { orderBy: { stepIndex: "asc" } },
        template: true,
      },
    });

    if (!instance) {
      return NextResponse.json({ error: "Active workflow not found" }, { status: 404 });
    }

    const currentStep = instance.steps.find((s) => s.stepIndex === instance.currentStep);
    if (!currentStep) {
      return NextResponse.json({ error: "No active step found" }, { status: 400 });
    }

    const requiredRole = currentStep.role.toLowerCase();
    if (requiredRole !== "system" && !["owner", "admin", "analyst", "viewer"].includes(requiredRole)) {
      return NextResponse.json({ error: "Workflow step has an invalid required role" }, { status: 409 });
    }
    if (requiredRole !== "system" && !hasWorkspaceRole(user, [requiredRole as "owner" | "admin" | "analyst" | "viewer"])) {
      return NextResponse.json({ error: "Your workspace role cannot complete this workflow step" }, { status: 403 });
    }
    if (currentStep.assigneeId && currentStep.assigneeId !== user.id && !hasWorkspaceRole(user, ["admin"])) {
      return NextResponse.json({ error: "This workflow step is assigned to another user" }, { status: 403 });
    }
    if (requiredRole === "system") {
      return NextResponse.json({ error: "System workflow steps cannot be completed manually" }, { status: 403 });
    }

    await prisma.$transaction(async (tx) => {
      // Update current step
      const claimed = await tx.workflowStep.updateMany({
        where: { id: currentStep.id, status: "in_review" },
        data: {
          status: body.action === "comment" ? "in_review" : body.action === "approve" ? "approved" : "rejected",
          decision: body.action !== "comment" ? body.action : null,
          comment: body.comments ?? null,
          completedAt: body.action !== "comment" ? new Date() : null,
          assigneeId: user.id,
        },
      });
      if (claimed.count !== 1) throw new Error("Workflow step was already completed");

      if (body.action === "reject") {
        // Reject entire workflow
        await tx.workflowInstance.update({
          where: { id },
          data: { status: "cancelled", completedAt: new Date() },
        });
      } else if (body.action === "approve") {
        const nextStepIndex = instance.currentStep + 1;
        const nextStep = instance.steps.find((s) => s.stepIndex === nextStepIndex);

        if (nextStep) {
          // Advance to next step
          await tx.workflowInstance.update({
            where: { id },
            data: { currentStep: nextStepIndex },
          });
          await tx.workflowStep.update({
            where: { id: nextStep.id },
            data: { status: "in_review" },
          });
        } else {
          // All steps approved — workflow complete
          await tx.workflowInstance.update({
            where: { id },
            data: { status: "completed", completedAt: new Date() },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: `workflow.step.${body.action}`,
          entity: `workflow:${id}`,
          metadata: {
            stepIndex: instance.currentStep,
            comments: body.comments,
          },
        },
      });
    });

    const updated = await prisma.workflowInstance.findUnique({
      where: { id },
      include: { steps: { orderBy: { stepIndex: "asc" } }, template: true },
    });

    return NextResponse.json({ instance: updated });
  } catch (err) {
    logger.error({ err }, "Failed to advance workflow");
    return NextResponse.json({ error: "Failed to advance workflow" }, { status: 500 });
  }
}

// ── DELETE: Cancel workflow ───────────────────────────────────────────────

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const prisma = getPrisma();

    const instance = await prisma.workflowInstance.findFirst({
      where: { id, workspaceId: user.workspaceId, status: "active" },
    });

    if (!instance) {
      return NextResponse.json({ error: "Active workflow not found" }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.workflowInstance.update({
        where: { id },
        data: { status: "cancelled", completedAt: new Date() },
      }),
      prisma.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "workflow.cancelled",
          entity: `workflow:${id}`,
          metadata: {},
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error({ err }, "Failed to cancel workflow");
    return NextResponse.json({ error: "Failed to cancel workflow" }, { status: 500 });
  }
}
