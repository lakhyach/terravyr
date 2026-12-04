/**
 * Workflow Instances API
 * POST /api/workflows/instances — Start a new workflow instance
 * GET /api/workflows/instances — List workflow instances for workspace
 */

import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { rethrowControlFlow } from "@/lib/http";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

// ── GET: List workflow instances ──────────────────────────────────────────

export async function GET() {
  try {
    const user = await requireUser();
    const prisma = getPrisma();

    const instances = await prisma.workflowInstance.findMany({
      where: { workspaceId: user.workspaceId },
      include: {
        template: { select: { id: true, name: true, type: true } },
        steps: {
          select: {
            id: true,
            stepIndex: true,
            role: true,
            status: true,
            assigneeId: true,
            decision: true,
            completedAt: true,
          },
          orderBy: { stepIndex: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ instances });
  } catch (err) {
    rethrowControlFlow(err);
    logger.error({ err }, "Failed to list workflow instances");
    return NextResponse.json({ error: "Failed to list workflows" }, { status: 500 });
  }
}

// ── POST: Start a new workflow instance ──────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const prisma = getPrisma();

    const body = await req.json() as {
      templateId: string;
      entityType: string;
      entityId: string;
      metadata?: Record<string, unknown>;
    };

    if (!body.templateId || !body.entityType || !body.entityId) {
      return NextResponse.json({ error: "templateId, entityType, entityId required" }, { status: 400 });
    }

    // Validate template belongs to workspace
    const template = await prisma.workflowTemplate.findFirst({
      where: { id: body.templateId, workspaceId: user.workspaceId, active: true },
    });
    if (!template) {
      return NextResponse.json({ error: "Workflow template not found" }, { status: 404 });
    }

    const steps = (template.steps as Array<{ name: string; assigneeRole?: string; deadline?: number }>) ?? [];

    // Create instance + steps in transaction
    const instance = await prisma.$transaction(async (tx) => {
      const inst = await tx.workflowInstance.create({
        data: {
          workspaceId: user.workspaceId,
          templateId: template.id,
          entityType: body.entityType,
          entityId: body.entityId,
          currentStep: 0,
          status: "active",
          initiatedBy: user.id,
          dueAt: steps[0]?.deadline
            ? new Date(Date.now() + steps[0].deadline * 24 * 60 * 60 * 1000)
            : null,
        },
      });

      // Create workflow steps
      for (let i = 0; i < steps.length; i++) {
        await tx.workflowStep.create({
          data: {
            instanceId: inst.id,
            stepIndex: i,
            role: steps[i].assigneeRole ?? "ANALYST",
            status: i === 0 ? "in_review" : "pending",
          },
        });
      }

      await tx.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "workflow.started",
          entity: `${body.entityType}:${body.entityId}`,
          metadata: { templateName: template.name, templateId: template.id },
        },
      });

      return inst;
    });

    return NextResponse.json({ instance }, { status: 201 });
  } catch (err) {
    logger.error({ err }, "Failed to start workflow instance");
    return NextResponse.json({ error: "Failed to start workflow" }, { status: 500 });
  }
}
