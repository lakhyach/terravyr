import type { WorkspaceData } from "../../../lib/workspace-data";

/**
 * Single source of truth for WorkspaceData test fixtures.
 *
 * Previously each unit test declared its own local `makeData` helper. That
 * duplication let the fixtures drift from the real `WorkspaceData` type
 * (missing `mappedHectares` / `queueCompletionPct`) and produced compile
 * errors under `tsc --noEmit` even while vitest passed.
 *
 * `WorkspaceDataOverrides` deliberately makes `metrics` deeply partial so a
 * test can override a single metric without restating the whole object.
 */
export type WorkspaceDataOverrides = Partial<Omit<WorkspaceData, "metrics">> & {
  metrics?: Partial<WorkspaceData["metrics"]>;
};

export const EMPTY_METRICS: WorkspaceData["metrics"] = {
  evidenceAverage: 0,
  workspaceReadiness: 0,
  supplierCount: 0,
  plotCount: 0,
  documentCount: 0,
  mappedHectares: 0,
  auditPackCount: 0,
  queueCompletionPct: 0,
};

export const EMPTY_USAGE: WorkspaceData["usage"] = {
  aiCreditsUsed: 0,
  aiCreditsLimit: 100,
  storageUsedGb: 0,
  storageLimitGb: 5,
  apiCalls: 0,
  apiLimit: 1000,
};

/** Build a fully-typed empty workspace, then apply shallow overrides. */
export function makeWorkspaceData(overrides: WorkspaceDataOverrides = {}): WorkspaceData {
  const base: WorkspaceData = {
    suppliers: [],
    plots: [],
    documents: [],
    reports: [],
    notifications: [],
    activity: [],
    aiJobs: [],
    apiTokens: [],
    webhookEndpoints: [],
    usage: { ...EMPTY_USAGE },
    metrics: { ...EMPTY_METRICS },
    reviewPackets: [],
    workspaceSignalModel: {} as WorkspaceData["workspaceSignalModel"],
    analytics: {} as WorkspaceData["analytics"],
  };

  const { metrics, ...rest } = overrides;
  return {
    ...base,
    ...rest,
    metrics: { ...base.metrics, ...(metrics ?? {}) },
  };
}
