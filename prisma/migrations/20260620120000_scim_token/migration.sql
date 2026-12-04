-- CreateTable: ScimToken
-- Enterprise IdP-facing SCIM Bearer Token per workspace
CREATE TABLE "ScimToken" (
    "id"          TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name"        TEXT NOT NULL,
    "hashedToken" TEXT NOT NULL,
    "prefix"      TEXT NOT NULL,
    "active"      BOOLEAN NOT NULL DEFAULT true,
    "expiresAt"   TIMESTAMP(3),
    "lastUsedAt"  TIMESTAMP(3),
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"   TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScimToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ScimToken_hashedToken_key" ON "ScimToken"("hashedToken");
CREATE INDEX "ScimToken_workspaceId_active_idx" ON "ScimToken"("workspaceId", "active");

-- AddForeignKey
ALTER TABLE "ScimToken" ADD CONSTRAINT "ScimToken_workspaceId_fkey"
    FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
