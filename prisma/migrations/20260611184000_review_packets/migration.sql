CREATE TABLE "ReviewPacket" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "audienceRole" TEXT NOT NULL,
    "recipientEmail" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "reviewStatus" TEXT NOT NULL DEFAULT 'pending',
    "decision" TEXT,
    "notes" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "viewedAt" TIMESTAMP(3),
    "lastAccessedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewPacket_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReviewPacket_tokenHash_key" ON "ReviewPacket"("tokenHash");
CREATE INDEX "ReviewPacket_workspaceId_status_idx" ON "ReviewPacket"("workspaceId", "status");
CREATE INDEX "ReviewPacket_reportId_idx" ON "ReviewPacket"("reportId");
CREATE INDEX "ReviewPacket_recipientEmail_idx" ON "ReviewPacket"("recipientEmail");

ALTER TABLE "ReviewPacket" ADD CONSTRAINT "ReviewPacket_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReviewPacket" ADD CONSTRAINT "ReviewPacket_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReviewPacket" ADD CONSTRAINT "ReviewPacket_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
