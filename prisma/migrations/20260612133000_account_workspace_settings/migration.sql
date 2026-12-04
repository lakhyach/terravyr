ALTER TABLE "User"
  ADD COLUMN "bio" TEXT,
  ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'UTC',
  ADD COLUMN "language" TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN "profilePreferences" JSONB,
  ADD COLUMN "notificationPreferences" JSONB;

ALTER TABLE "Workspace"
  ADD COLUMN "dataRegion" TEXT,
  ADD COLUMN "brandName" TEXT,
  ADD COLUMN "brandDomain" TEXT,
  ADD COLUMN "retentionPolicy" TEXT NOT NULL DEFAULT 'Evidence retained until workspace owner exports or deletes records.';
