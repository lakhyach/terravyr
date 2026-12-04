/**
 * Terravyr Workflow Engine
 *
 * State-machine based multi-step approval workflows for compliance artifacts.
 * Supports DDS approval, evidence validation, supplier onboarding, and risk override workflows.
 *
 * DB models: WorkflowTemplate, WorkflowInstance, WorkflowStep (in prisma/schema.prisma)
 */

import { getPrisma, withDatabaseRetry } from "@/lib/db";

export type WorkflowType =
  | "dds_approval"
  | "evidence_validation"
  | "supplier_onboarding"
  | "risk_override";

export type WorkflowStatus = "active" | "approved" | "rejected" | "cancelled" | "expired";
export type StepStatus = "pending" | "in_review" | "approved" | "rejected" | "skipped";
export type StepDecision = "approved" | "rejected" | "requested_changes";

export type WorkflowStepDefinition = {
  name: string;
  assigneeRole: string;    // "analyst" | "admin" | "owner"
  slaHours: number;        // Hours before escalation
  optional?: boolean;
};

// ─── Built-in workflow templates ──────────────────────────────────────────

export const BUILT_IN_WORKFLOWS: Record<WorkflowType, { name: string; steps: WorkflowStepDefinition[] }> = {
  dds_approval: {
    name: "DDS Approval Workflow",
    steps: [
      { name: "Analyst Review", assigneeRole: "analyst", slaHours: 24 },
      { name: "Compliance Officer Review", assigneeRole: "admin", slaHours: 48 },
      { name: "Manager Sign-Off", assigneeRole: "owner", slaHours: 72 },
    ],
  },
  evidence_validation: {
    name: "Evidence Validation Workflow",
    steps: [
      { name: "AI Review", assigneeRole: "system", slaHours: 1, optional: true },
      { name: "Analyst Review", assigneeRole: "analyst", slaHours: 24 },
      { name: "Compliance Officer Approval", assigneeRole: "admin", slaHours: 48, optional: true },
    ],
  },
  supplier_onboarding: {
    name: "Supplier Onboarding Approval",
    steps: [
      { name: "Procurement Manager Review", assigneeRole: "admin", slaHours: 48 },
      { name: "Compliance Officer Review", assigneeRole: "admin", slaHours: 72 },
    ],
  },
  risk_override: {
    name: "Risk Override Workflow",
    steps: [
      { name: "Justification Required", assigneeRole: "analyst", slaHours: 24 },
      { name: "Compliance Officer Approval", assigneeRole: "admin", slaHours: 48 },
      { name: "Manager Final Approval", assigneeRole: "owner", slaHours: 72 },
    ],
  },
};

// ─── Start a workflow instance ─────────────────────────────────────────────

export async function startWorkflow(params: {
  workspaceId: string;
  initiatedBy: string;
  type: WorkflowType;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}): Promise<string /* instanceId */> {
  const prisma = getPrisma();
  const { workspaceId, initiatedBy, type, entityType, entityId } = params;

  const template = BUILT_IN_WORKFLOWS[type];
  const deadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days default

  const instance = await withDatabaseRetry(
    () =>
      prisma.workflowInstance.create({
        data: {
          workspaceId,
          templateId: `builtin:${type}`,
          entityType,
          entityId,
          currentStep: 0,
          status: "active",
          dueAt: deadline,
          initiatedBy,
          steps: {
            create: template.steps.map((step, i) => ({
              stepIndex: i,
              role: step.assigneeRole,
              status: i === 0 ? "in_review" : "pending",
              dueAt: new Date(Date.now() + step.slaHours * 60 * 60 * 1000),
            })),
          },
        },
        include: { steps: true },
      }),
    { label: "workflow-start" },
  );

  // Audit log
  await prisma.auditLog.create({
    data: {
      workspaceId,
      action: `workflow.${type}.started`,
      entity: entityType,
      metadata: { entityId, instanceId: instance.id, initiatedBy },
    },
  });

  return instance.id;
}

// ─── Advance a step (approve / reject) ───────────────────────────────────

export async function advanceWorkflowStep(params: {
  instanceId: string;
  workspaceId: string;
  userId: string;
  decision: StepDecision;
  comment?: string;
}): Promise<{ status: WorkflowStatus; nextStep: string | null }> {
  const prisma = getPrisma();
  const { instanceId, workspaceId, userId, decision, comment } = params;

  const instance = await prisma.workflowInstance.findFirst({
    where: { id: instanceId, workspaceId },
    include: { steps: { orderBy: { stepIndex: "asc" } } },
  });

  if (!instance) throw new Error("Workflow instance not found");
  if (instance.status !== "active") throw new Error(`Workflow is already ${instance.status}`);

  const currentStep = instance.steps.find(s => s.stepIndex === instance.currentStep);
  if (!currentStep) throw new Error("Current step not found");

  // Update step
  await prisma.workflowStep.update({
    where: { id: currentStep.id },
    data: {
      status: decision === "approved" ? "approved" : "rejected",
      decision,
      comment: comment ?? null,
      assigneeId: userId,
      completedAt: new Date(),
    },
  });

  // Audit log
  await prisma.auditLog.create({
    data: {
      workspaceId,
      action: `workflow.step.${decision}`,
      entity: instance.entityType,
      metadata: { entityId: instance.entityId, instanceId, stepIndex: currentStep.stepIndex, userId },
    },
  });

  // If rejected — close workflow
  if (decision === "rejected") {
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { status: "rejected", completedAt: new Date() },
    });
    return { status: "rejected", nextStep: null };
  }

  // Advance to next step
  const nextStepIndex = instance.currentStep + 1;
  const nextStep = instance.steps.find(s => s.stepIndex === nextStepIndex);

  if (!nextStep) {
    // All steps approved — complete workflow
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { status: "approved", currentStep: nextStepIndex, completedAt: new Date() },
    });
    return { status: "approved", nextStep: null };
  }

  // Activate next step
  await prisma.$transaction([
    prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { currentStep: nextStepIndex },
    }),
    prisma.workflowStep.update({
      where: { id: nextStep.id },
      data: { status: "in_review" },
    }),
  ]);

  return { status: "active", nextStep: `Step ${nextStep.stepIndex + 1}` };
}

// ─── Get workflow instances for a workspace ───────────────────────────────

export async function getWorkflowInstances(params: {
  workspaceId: string;
  status?: WorkflowStatus;
  entityType?: string;
  assigneeRole?: string;
}) {
  const prisma = getPrisma();
  const { workspaceId, status, entityType } = params;

  return withDatabaseRetry(
    () =>
      prisma.workflowInstance.findMany({
        where: {
          workspaceId,
          ...(status ? { status } : {}),
          ...(entityType ? { entityType } : {}),
        },
        include: {
          steps: { orderBy: { stepIndex: "asc" } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    { label: "workflow-list" },
  );
}

// ─── Get items assigned to a user (inbox) ────────────────────────────────

export async function getWorkflowInbox(params: {
  workspaceId: string;
  userRole: string;
}): Promise<Array<{
  instanceId: string;
  entityType: string;
  entityId: string;
  stepName: string;
  workflowType: string;
  dueAt: Date | null;
}>> {
  const prisma = getPrisma();
  const { workspaceId, userRole } = params;

  const steps = await withDatabaseRetry(
    () =>
      prisma.workflowStep.findMany({
        where: {
          status: "in_review",
          role: userRole,
          instance: { workspaceId, status: "active" },
        },
        include: {
          instance: true,
        },
        orderBy: { dueAt: "asc" },
        take: 20,
      }),
    { label: "workflow-inbox" },
  );

  return steps.map(s => ({
    instanceId: s.instanceId,
    entityType: s.instance.entityType,
    entityId: s.instance.entityId,
    stepName: `Step ${s.stepIndex + 1}`,
    workflowType: s.instance.templateId.replace("builtin:", ""),
    dueAt: s.dueAt ?? null,
  }));
}

// ─── Cancel a workflow ────────────────────────────────────────────────────

export async function cancelWorkflow(params: {
  instanceId: string;
  workspaceId: string;
  userId: string;
  reason: string;
}): Promise<void> {
  const prisma = getPrisma();
  const { instanceId, workspaceId, userId, reason } = params;

  await withDatabaseRetry(
    () =>
      prisma.$transaction([
        prisma.workflowInstance.update({
          where: { id: instanceId, workspaceId },
          data: { status: "cancelled", completedAt: new Date() },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId,
            action: "workflow.cancelled",
            entity: "workflow_instance",
            metadata: { instanceId, userId, reason },
          },
        }),
      ]),
    { label: "workflow-cancel" },
  );
}
