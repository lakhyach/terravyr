-- Queue and webhook resilience controls.

ALTER TABLE "WebhookDelivery" ADD COLUMN "lockedAt" TIMESTAMP(3);
ALTER TABLE "WebhookDelivery" ADD COLUMN "lockToken" TEXT;

CREATE INDEX "WebhookDelivery_status_lockedAt_idx" ON "WebhookDelivery"("status", "lockedAt");

CREATE UNIQUE INDEX "AiJob_workspaceId_type_inputHash_promptVersion_key"
  ON "AiJob"("workspaceId", "type", "inputHash", "promptVersion");
