-- Backfill columns, indexes, and foreign keys that exist in schema.prisma but
-- were never captured in a migration.
--
-- The earlier `20260803180000_backfill_missing_models` migration added the 12
-- entirely-missing TABLES. This one closes the remaining gap on tables that did
-- exist but had drifted: 20 columns, 8 indexes, and 2 foreign keys.
--
-- Why this matters: `Subscription.cancelAtPeriodEnd` backs subscription
-- cancellation, and `Supplier.notes` / `Supplier.region` are read by the
-- supplier detail page. On a database built purely from migrations those reads
-- fail at runtime even though the Prisma client types compile fine.
--
-- Every statement is idempotent so this is safe to re-run and safe on
-- environments where the columns were already added out-of-band.

-- AlterTable
ALTER TABLE "ApiKey" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "EvidenceDocument" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "lifecycleState" TEXT,
ADD COLUMN IF NOT EXISTS "retainUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Plot" ADD COLUMN IF NOT EXISTS "areaDiscrepancy" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "boundaryVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "calculatedHectares" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "geojson" JSONB,
ADD COLUMN IF NOT EXISTS "gfwAlertActive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "gfwAlertDate" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "gfwAlertType" TEXT,
ADD COLUMN IF NOT EXISTS "gfwLastChecked" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "gfwRiskScore" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "polygonSource" TEXT;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "notes" TEXT,
ADD COLUMN IF NOT EXISTS "region" TEXT;

-- AlterTable
ALTER TABLE "Workspace" ADD COLUMN IF NOT EXISTS "ssoConfigId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EvidenceDocument_workspaceId_lifecycleState_idx" ON "EvidenceDocument"("workspaceId", "lifecycleState");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EvidenceDocument_expiresAt_idx" ON "EvidenceDocument"("expiresAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EvidenceDocument_workspaceId_updatedAt_idx" ON "EvidenceDocument"("workspaceId", "updatedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Plot_gfwAlertActive_idx" ON "Plot"("gfwAlertActive");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Plot_workspaceId_updatedAt_idx" ON "Plot"("workspaceId", "updatedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Report_workspaceId_createdAt_idx" ON "Report"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Supplier_workspaceId_updatedAt_idx" ON "Supplier"("workspaceId", "updatedAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DeviceSession_userId_fkey') THEN
    ALTER TABLE "DeviceSession" ADD CONSTRAINT "DeviceSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Workspace_ssoConfigId_fkey') THEN
    ALTER TABLE "Workspace" ADD CONSTRAINT "Workspace_ssoConfigId_fkey" FOREIGN KEY ("ssoConfigId") REFERENCES "SsoConfig"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
