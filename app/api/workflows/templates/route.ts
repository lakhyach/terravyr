/**
 * Workflow Templates API
 * GET /api/workflows/templates — List templates for workspace
 * POST /api/workflows/templates — Create a new workflow template
 */

import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { rethrowControlFlow } from "@/lib/http";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

// Built-in EUDR workflow templates seeded on first call if workspace has none
const DEFAULT_TEMPLATES = [
  {
    name: "DDS Approval",
    type: "dds_approval",
    steps: [
      { name: "Analyst Review", assigneeRole: "ANALYST", deadline: 3 },
      { name: "Compliance Officer Review", assigneeRole: "ADMIN", deadline: 5 },
      { name: "Manager Sign-Off", assigneeRole: "OWNER", deadline: 2 },
    ],
  },
  {
    name: "Evidence Validation",
    type: "evidence_validation",
    steps: [
      { name: "AI Review", assigneeRole: "ANALYST", deadline: 1 },
      { name: "Analyst Review", assigneeRole: "ANALYST", deadline: 3 },
      { name: "Officer Final Approval", assigneeRole: "ADMIN", deadline: 2 },
    ],
  },
  {
    name: "Supplier Onboarding",
    type: "supplier_onboarding",
    steps: [
      { name: "Procurement Manager Review", assigneeRole: "ANALYST", deadline: 5 },
      { name: "Compliance Officer Review", assigneeRole: "ADMIN", deadline: 3 },
    ],
  },
  {
    name: "Risk Override",
    type: "risk_override",
    steps: [
      { name: "Justification Required", assigneeRole: "ANALYST", deadline: 2 },
      { name: "Officer Approval", assigneeRole: "ADMIN", deadline: 3 },
      { name: "Manager Final", assigneeRole: "OWNER", deadline: 2 },
    ],
  },
];

export async function GET() {
  try {
    const user = await requireUser();
    const prisma = getPrisma();

    let templates = await prisma.workflowTemplate.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "asc" },
    });

    // Seed default templates if workspace has none
    if (templates.length === 0) {
      await prisma.workflowTemplate.createMany({
        data: DEFAULT_TEMPLATES.map((t) => ({
          workspaceId: user.workspaceId,
          name: t.name,
          type: t.type,
          steps: t.steps,
          active: true,
        })),
      });
      templates = await prisma.workflowTemplate.findMany({
        where: { workspaceId: user.workspaceId },
        orderBy: { createdAt: "asc" },
      });
    }

    return NextResponse.json({ templates });
  } catch (err) {
    rethrowControlFlow(err);
    logger.error({ err }, "Failed to list workflow templates");
    return NextResponse.json({ error: "Failed to list templates" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const prisma = getPrisma();

    const body = await req.json() as {
      name: string;
      type: string;
      steps: Array<{ name: string; assigneeRole?: string; deadline?: number }>;
    };

    if (!body.name || !body.type || !Array.isArray(body.steps) || body.steps.length === 0) {
      return NextResponse.json({ error: "name, type, and steps are required" }, { status: 400 });
    }

    if (body.name.length > 100) {
      return NextResponse.json({ error: "name must be under 100 characters" }, { status: 400 });
    }

    const template = await prisma.workflowTemplate.create({
      data: {
        workspaceId: user.workspaceId,
        name: body.name.trim(),
        type: body.type.trim(),
        steps: body.steps,
        active: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "workflow.template.created",
        entity: `workflow_template:${template.id}`,
        metadata: { name: template.name, type: template.type },
      },
    });

    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    logger.error({ err }, "Failed to create workflow template");
    return NextResponse.json({ error: "Failed to create template" }, { status: 500 });
  }
}
