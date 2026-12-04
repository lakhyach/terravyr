-- Scale refactor: composite indexes that support the bounded ORDER BY ... LIMIT
-- queries in getWorkspaceData() and the /api/suppliers cursor pagination.
-- Each query filters by workspaceId and orders by updatedAt/createdAt DESC with a
-- LIMIT; a matching composite index turns a filtered full sort into an index
-- range scan + limit. Idempotent (IF NOT EXISTS) — safe to re-run.

CREATE INDEX IF NOT EXISTS "Supplier_workspaceId_updatedAt_idx"
  ON "Supplier" ("workspaceId", "updatedAt");

CREATE INDEX IF NOT EXISTS "Plot_workspaceId_updatedAt_idx"
  ON "Plot" ("workspaceId", "updatedAt");

CREATE INDEX IF NOT EXISTS "EvidenceDocument_workspaceId_updatedAt_idx"
  ON "EvidenceDocument" ("workspaceId", "updatedAt");

CREATE INDEX IF NOT EXISTS "Report_workspaceId_createdAt_idx"
  ON "Report" ("workspaceId", "createdAt");
