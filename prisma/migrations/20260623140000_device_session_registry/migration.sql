-- Server-side session registry for device management & selective revocation.
CREATE TABLE IF NOT EXISTS "DeviceSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "userAgent" TEXT,
  "browser" TEXT,
  "os" TEXT,
  "deviceType" TEXT,
  "ip" TEXT,
  "country" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  "revokedReason" TEXT,
  CONSTRAINT "DeviceSession_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "DeviceSession_userId_idx" ON "DeviceSession"("userId");
CREATE INDEX IF NOT EXISTS "DeviceSession_userId_revokedAt_idx" ON "DeviceSession"("userId", "revokedAt");
