-- Continue adding tables from migration 20260618150000_realtime_enterprise_extensions.
-- (SsoConfig and AccountDeletion were created in the prior failed attempt.)

CREATE TABLE "SupplierPortalRequest" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "supplierId" TEXT,
  "token" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "supplierName" TEXT NOT NULL,
  "supplierEmail" TEXT NOT NULL,
  "recipientName" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "payload" JSONB,
  "questionnaire" JSONB,
  "responsePayload" JSONB,
  "progress" INTEGER NOT NULL DEFAULT 0,
  "respondedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SupplierPortalRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupplierPortalRequest_token_key" ON "SupplierPortalRequest"("token");
CREATE UNIQUE INDEX "SupplierPortalRequest_tokenHash_key" ON "SupplierPortalRequest"("tokenHash");
CREATE INDEX "SupplierPortalRequest_workspaceId_status_idx" ON "SupplierPortalRequest"("workspaceId", "status");
CREATE INDEX "SupplierPortalRequest_supplierId_idx" ON "SupplierPortalRequest"("supplierId");
ALTER TABLE "SupplierPortalRequest" ADD CONSTRAINT "SupplierPortalRequest_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SupplierPortalAttachment" (
  "id" TEXT NOT NULL,
  "portalId" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupplierPortalAttachment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SupplierPortalAttachment_portalId_idx" ON "SupplierPortalAttachment"("portalId");
ALTER TABLE "SupplierPortalAttachment" ADD CONSTRAINT "SupplierPortalAttachment_portalId_fkey" FOREIGN KEY ("portalId") REFERENCES "SupplierPortalRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SupplierPortalHistory" (
  "id" TEXT NOT NULL,
  "portalId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "actor" TEXT NOT NULL,
  "detail" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupplierPortalHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SupplierPortalHistory_portalId_createdAt_idx" ON "SupplierPortalHistory"("portalId", "createdAt");
ALTER TABLE "SupplierPortalHistory" ADD CONSTRAINT "SupplierPortalHistory_portalId_fkey" FOREIGN KEY ("portalId") REFERENCES "SupplierPortalRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ReviewPacketComment" (
  "id" TEXT NOT NULL,
  "packetId" TEXT NOT NULL,
  "authorEmail" TEXT NOT NULL,
  "authorName" TEXT,
  "body" TEXT NOT NULL,
  "decision" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReviewPacketComment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ReviewPacketComment_packetId_createdAt_idx" ON "ReviewPacketComment"("packetId", "createdAt");
ALTER TABLE "ReviewPacketComment" ADD CONSTRAINT "ReviewPacketComment_packetId_fkey" FOREIGN KEY ("packetId") REFERENCES "ReviewPacket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ReviewPacketEvent" (
  "id" TEXT NOT NULL,
  "packetId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "actor" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReviewPacketEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ReviewPacketEvent_packetId_createdAt_idx" ON "ReviewPacketEvent"("packetId", "createdAt");
ALTER TABLE "ReviewPacketEvent" ADD CONSTRAINT "ReviewPacketEvent_packetId_fkey" FOREIGN KEY ("packetId") REFERENCES "ReviewPacket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "cadence" TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "pendingChange" JSONB;
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "dunningStage" TEXT;
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "dunningLastSentAt" TIMESTAMP(3);
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "scheduledDowngradeAt" TIMESTAMP(3);

CREATE TABLE "ScimUser" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "externalId" TEXT NOT NULL,
  "userName" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "givenName" TEXT,
  "familyName" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "rawPayload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScimUser_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ScimUser_workspaceId_externalId_key" ON "ScimUser"("workspaceId", "externalId");
CREATE INDEX "ScimUser_workspaceId_email_idx" ON "ScimUser"("workspaceId", "email");
ALTER TABLE "ScimUser" ADD CONSTRAINT "ScimUser_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ScimGroup" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "externalId" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "rawPayload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScimGroup_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ScimGroup_workspaceId_externalId_key" ON "ScimGroup"("workspaceId", "externalId");
CREATE INDEX "ScimGroup_workspaceId_idx" ON "ScimGroup"("workspaceId");
ALTER TABLE "ScimGroup" ADD CONSTRAINT "ScimGroup_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ScimGroupMember" (
  "id" TEXT NOT NULL,
  "groupId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "workspaceId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ScimGroupMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ScimGroupMember_groupId_userId_key" ON "ScimGroupMember"("groupId", "userId");
ALTER TABLE "ScimGroupMember" ADD CONSTRAINT "ScimGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ScimGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ScimGroupMember" ADD CONSTRAINT "ScimGroupMember_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ComplianceExport" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "format" TEXT NOT NULL,
  "reportId" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ComplianceExport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ComplianceExport_workspaceId_format_generatedAt_idx" ON "ComplianceExport"("workspaceId", "format", "generatedAt");
ALTER TABLE "ComplianceExport" ADD CONSTRAINT "ComplianceExport_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
