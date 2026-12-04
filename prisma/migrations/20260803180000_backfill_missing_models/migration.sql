-- Backfills the 12 models that exist in prisma/schema.prisma but were never
-- given a migration. Without this, a clean `prisma migrate deploy` produces a
-- database missing these tables and every route touching them fails at runtime
-- with P2021 (table does not exist).
--
-- Generated from `prisma migrate diff --from-empty --to-schema` so the DDL is
-- exactly what the schema declares. Idempotent (IF NOT EXISTS + guarded FKs),
-- so it is safe to apply to an environment where some tables already exist.

-- CreateTable
CREATE TABLE IF NOT EXISTS "MfaCredential" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "totpSecret" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "backupCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MfaCredential_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "DdsRecord" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "supplierId" TEXT,
    "referenceNumber" TEXT,
    "commodity" TEXT NOT NULL,
    "countryOfOrigin" TEXT NOT NULL,
    "periodFrom" TIMESTAMP(3) NOT NULL,
    "periodTo" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "riskLevel" TEXT,
    "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "aiSummary" TEXT,
    "supplierIds" JSONB,
    "plotIds" JSONB,
    "evidenceIds" JSONB,
    "submittedAt" TIMESTAMP(3),
    "submittedBy" TEXT,
    "tracesNtRef" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DdsRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "TracesNtSubmission" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "ddsRecordId" TEXT NOT NULL,
    "tracesRef" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "submittedAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "responsePayload" JSONB,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "nextRetryAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TracesNtSubmission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PortalInvitation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "invitedBy" TEXT NOT NULL,
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "token" TEXT NOT NULL,
    "emailSentAt" TIMESTAMP(3),
    "remindersSent" INTEGER NOT NULL DEFAULT 0,
    "lastReminderAt" TIMESTAMP(3),

    CONSTRAINT "PortalInvitation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SsoConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'saml',
    "metadataUrl" TEXT,
    "entityId" TEXT,
    "ssoUrl" TEXT,
    "certificate" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "domains" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SsoConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AccountDeletion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "AccountDeletion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CopilotConversation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "messages" JSONB NOT NULL,
    "summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CopilotConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkspaceAlert" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkspaceAlert_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SupplyChainNode" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "nodeType" TEXT NOT NULL,
    "tier" INTEGER NOT NULL,
    "parentNodeId" TEXT,
    "commodity" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplyChainNode_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkflowTemplate" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "steps" JSONB NOT NULL,
    "slaHours" INTEGER NOT NULL DEFAULT 72,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkflowTemplate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkflowInstance" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "currentStep" INTEGER NOT NULL DEFAULT 0,
    "initiatedBy" TEXT,
    "completedAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkflowInstance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkflowStep" (
    "id" TEXT NOT NULL,
    "instanceId" TEXT NOT NULL,
    "stepIndex" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "assigneeId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decision" TEXT,
    "comment" TEXT,
    "completedAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkflowStep_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "MfaCredential_userId_key" ON "MfaCredential"("userId");
CREATE INDEX IF NOT EXISTS "MfaCredential_userId_idx" ON "MfaCredential"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "DdsRecord_referenceNumber_key" ON "DdsRecord"("referenceNumber");
CREATE INDEX IF NOT EXISTS "DdsRecord_workspaceId_status_idx" ON "DdsRecord"("workspaceId", "status");
CREATE INDEX IF NOT EXISTS "DdsRecord_workspaceId_commodity_idx" ON "DdsRecord"("workspaceId", "commodity");
CREATE UNIQUE INDEX IF NOT EXISTS "TracesNtSubmission_ddsRecordId_key" ON "TracesNtSubmission"("ddsRecordId");
CREATE INDEX IF NOT EXISTS "TracesNtSubmission_workspaceId_status_idx" ON "TracesNtSubmission"("workspaceId", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "PortalInvitation_token_key" ON "PortalInvitation"("token");
CREATE INDEX IF NOT EXISTS "PortalInvitation_workspaceId_status_idx" ON "PortalInvitation"("workspaceId", "status");
CREATE INDEX IF NOT EXISTS "PortalInvitation_supplierId_idx" ON "PortalInvitation"("supplierId");
CREATE INDEX IF NOT EXISTS "PortalInvitation_token_idx" ON "PortalInvitation"("token");
CREATE UNIQUE INDEX IF NOT EXISTS "SsoConfig_workspaceId_key" ON "SsoConfig"("workspaceId");
CREATE UNIQUE INDEX IF NOT EXISTS "AccountDeletion_userId_key" ON "AccountDeletion"("userId");
CREATE INDEX IF NOT EXISTS "CopilotConversation_workspaceId_userId_idx" ON "CopilotConversation"("workspaceId", "userId");
CREATE INDEX IF NOT EXISTS "CopilotConversation_workspaceId_updatedAt_idx" ON "CopilotConversation"("workspaceId", "updatedAt");
CREATE INDEX IF NOT EXISTS "WorkspaceAlert_workspaceId_resolved_idx" ON "WorkspaceAlert"("workspaceId", "resolved");
CREATE INDEX IF NOT EXISTS "WorkspaceAlert_workspaceId_severity_idx" ON "WorkspaceAlert"("workspaceId", "severity");
CREATE INDEX IF NOT EXISTS "WorkspaceAlert_workspaceId_type_idx" ON "WorkspaceAlert"("workspaceId", "type");
CREATE INDEX IF NOT EXISTS "SupplyChainNode_workspaceId_idx" ON "SupplyChainNode"("workspaceId");
CREATE INDEX IF NOT EXISTS "SupplyChainNode_supplierId_idx" ON "SupplyChainNode"("supplierId");
CREATE INDEX IF NOT EXISTS "SupplyChainNode_parentNodeId_idx" ON "SupplyChainNode"("parentNodeId");
CREATE INDEX IF NOT EXISTS "SupplyChainNode_workspaceId_tier_idx" ON "SupplyChainNode"("workspaceId", "tier");
CREATE INDEX IF NOT EXISTS "WorkflowTemplate_workspaceId_type_idx" ON "WorkflowTemplate"("workspaceId", "type");
CREATE INDEX IF NOT EXISTS "WorkflowInstance_workspaceId_status_idx" ON "WorkflowInstance"("workspaceId", "status");
CREATE INDEX IF NOT EXISTS "WorkflowInstance_workspaceId_entityType_entityId_idx" ON "WorkflowInstance"("workspaceId", "entityType", "entityId");
CREATE INDEX IF NOT EXISTS "WorkflowInstance_templateId_idx" ON "WorkflowInstance"("templateId");
CREATE INDEX IF NOT EXISTS "WorkflowStep_instanceId_stepIndex_idx" ON "WorkflowStep"("instanceId", "stepIndex");
CREATE INDEX IF NOT EXISTS "WorkflowStep_assigneeId_status_idx" ON "WorkflowStep"("assigneeId", "status");
CREATE INDEX IF NOT EXISTS "WorkflowStep_role_status_idx" ON "WorkflowStep"("role", "status");

-- AddForeignKey (guarded: ADD CONSTRAINT has no IF NOT EXISTS in PostgreSQL)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MfaCredential_userId_fkey') THEN
    ALTER TABLE "MfaCredential" ADD CONSTRAINT "MfaCredential_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DdsRecord_workspaceId_fkey') THEN
    ALTER TABLE "DdsRecord" ADD CONSTRAINT "DdsRecord_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DdsRecord_supplierId_fkey') THEN
    ALTER TABLE "DdsRecord" ADD CONSTRAINT "DdsRecord_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TracesNtSubmission_workspaceId_fkey') THEN
    ALTER TABLE "TracesNtSubmission" ADD CONSTRAINT "TracesNtSubmission_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TracesNtSubmission_ddsRecordId_fkey') THEN
    ALTER TABLE "TracesNtSubmission" ADD CONSTRAINT "TracesNtSubmission_ddsRecordId_fkey" FOREIGN KEY ("ddsRecordId") REFERENCES "DdsRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PortalInvitation_workspaceId_fkey') THEN
    ALTER TABLE "PortalInvitation" ADD CONSTRAINT "PortalInvitation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PortalInvitation_supplierId_fkey') THEN
    ALTER TABLE "PortalInvitation" ADD CONSTRAINT "PortalInvitation_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CopilotConversation_workspaceId_fkey') THEN
    ALTER TABLE "CopilotConversation" ADD CONSTRAINT "CopilotConversation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WorkspaceAlert_workspaceId_fkey') THEN
    ALTER TABLE "WorkspaceAlert" ADD CONSTRAINT "WorkspaceAlert_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SupplyChainNode_workspaceId_fkey') THEN
    ALTER TABLE "SupplyChainNode" ADD CONSTRAINT "SupplyChainNode_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SupplyChainNode_supplierId_fkey') THEN
    ALTER TABLE "SupplyChainNode" ADD CONSTRAINT "SupplyChainNode_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SupplyChainNode_parentNodeId_fkey') THEN
    ALTER TABLE "SupplyChainNode" ADD CONSTRAINT "SupplyChainNode_parentNodeId_fkey" FOREIGN KEY ("parentNodeId") REFERENCES "SupplyChainNode"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WorkflowTemplate_workspaceId_fkey') THEN
    ALTER TABLE "WorkflowTemplate" ADD CONSTRAINT "WorkflowTemplate_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WorkflowInstance_templateId_fkey') THEN
    ALTER TABLE "WorkflowInstance" ADD CONSTRAINT "WorkflowInstance_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "WorkflowTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WorkflowInstance_workspaceId_fkey') THEN
    ALTER TABLE "WorkflowInstance" ADD CONSTRAINT "WorkflowInstance_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WorkflowStep_instanceId_fkey') THEN
    ALTER TABLE "WorkflowStep" ADD CONSTRAINT "WorkflowStep_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "WorkflowInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
