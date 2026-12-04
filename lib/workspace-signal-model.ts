export type WorkspaceSignalTier = "dormant" | "low" | "warming" | "active" | "strong" | "illuminated";

export type SignalDate = Date | string;

export type WorkspaceSignalInput = {
  readiness: number;
  suppliers: Array<{ evidencePct: number; risk: string; createdAt: SignalDate; updatedAt: SignalDate }>;
  plots: Array<{ deforestationRisk: string; evidenceStatus: string; hectares: number; createdAt: SignalDate; updatedAt: SignalDate }>;
  documents: Array<{ status: string; confidence: number; createdAt: SignalDate; updatedAt: SignalDate }>;
  reports: Array<{ status: string; createdAt: SignalDate; exports: Array<{ createdAt: SignalDate }> }>;
  reviewPackets: Array<{ status: string; reviewStatus: string; decision: string | null; createdAt: SignalDate; updatedAt: SignalDate }>;
  aiJobs: Array<{ status: string; confidence: number | null; createdAt: SignalDate; updatedAt: SignalDate }>;
  auditLogs: Array<{ action: string; entity: string; createdAt: SignalDate }>;
  now?: Date;
};

export type WorkspaceSignalModel = {
  readiness: number;
  riskPressure: number;
  corridorStability: number;
  activityVelocity: number;
  evidenceCoverage: number;
  aiThroughput: number;
  reviewVelocity: number;
  exportVelocity: number;
  supplierCount: number;
  plotCount: number;
  evidenceCount: number;
  aiJobCount: number;
  reviewCount: number;
  auditPackCount: number;
  exportCount: number;
  signalTier: WorkspaceSignalTier;
  // Visual system integration signals
  fieldIntensity: number;
  pulseFrequency: number;
  turbulenceLevel: number;
  brightnessModulation: number;
  isDormant: boolean;
};

const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function clamp(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function toTime(value: SignalDate) {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function average(values: number[]) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function recentCount(values: SignalDate[], now: Date) {
  const timestamp = now.getTime();
  return values.filter((value) => {
    const time = toTime(value);
    return Number.isFinite(time) && timestamp - time <= RECENT_WINDOW_MS;
  }).length;
}

function tierFor(readiness: number): WorkspaceSignalTier {
  if (readiness <= 0) return "dormant";
  if (readiness < 25) return "low";
  if (readiness < 50) return "warming";
  if (readiness < 75) return "active";
  if (readiness < 90) return "strong";
  return "illuminated";
}

export function deriveWorkspaceSignalModel(input: WorkspaceSignalInput): WorkspaceSignalModel {
  const now = input.now ?? new Date();
  const supplierCount = input.suppliers.length;
  const plotCount = input.plots.length;
  const evidenceCount = input.documents.length;
  const aiJobCount = input.aiJobs.length;
  const reviewCount = input.reviewPackets.length;
  const auditPackCount = input.reports.length;
  const exportCount = input.reports.reduce((sum, report) => sum + report.exports.length, 0);

  const readiness = clamp(input.readiness);
  const supplierEvidence = average(input.suppliers.map((supplier) => supplier.evidencePct));
  const evidenceConfidence = average(input.documents.map((document) => document.confidence));
  const readyDocuments = input.documents.filter((document) => ["EXTRACTED", "VALIDATED"].includes(document.status)).length;
  const evidenceCoverage = clamp(evidenceCount ? (readyDocuments / evidenceCount) * 60 + evidenceConfidence * 0.4 : 0);
  const plotCoverage = supplierCount ? Math.min(100, (plotCount / supplierCount) * 100) : 0;
  const reportCoverage = supplierCount ? Math.min(100, (auditPackCount / supplierCount) * 100) : 0;
  const corridorStability = clamp(supplierEvidence * 0.44 + plotCoverage * 0.22 + evidenceCoverage * 0.24 + reportCoverage * 0.1);

  const highRiskPlots = input.plots.filter((plot) => !/low|unassessed/i.test(plot.deforestationRisk)).length;
  const riskySuppliers = input.suppliers.filter((supplier) => !/low/i.test(supplier.risk)).length;
  const reviewDocuments = input.documents.filter((document) => ["NEEDS_REVIEW", "REJECTED"].includes(document.status)).length;
  const failedAiJobs = input.aiJobs.filter((job) => job.status === "failed").length;
  const riskPressure = clamp(
    highRiskPlots * 18 +
      riskySuppliers * 14 +
      reviewDocuments * 12 +
      failedAiJobs * 12,
  );

  const activityVelocity = clamp(recentCount(input.auditLogs.map((event) => event.createdAt), now) * 16);
  const completedAiJobs = input.aiJobs.filter((job) => job.status === "completed").length;
  const aiThroughput = clamp(aiJobCount ? (completedAiJobs / aiJobCount) * 72 + recentCount(input.aiJobs.map((job) => job.updatedAt), now) * 8 : 0);
  const submittedReviews = input.reviewPackets.filter((packet) => packet.reviewStatus === "submitted" || packet.decision).length;
  const reviewVelocity = clamp(reviewCount ? (submittedReviews / reviewCount) * 60 + recentCount(input.reviewPackets.map((packet) => packet.updatedAt), now) * 10 : 0);
  const recentExports = recentCount(input.reports.flatMap((report) => report.exports.map((record) => record.createdAt)), now);
  const exportVelocity = clamp(exportCount ? Math.min(70, exportCount * 18) + recentExports * 14 : 0);

  // Visual system integration signals
  const isDormant = supplierCount === 0 && plotCount === 0 && evidenceCount === 0;
  const fieldIntensity = isDormant ? 0 : clamp(readiness * 0.4 + activityVelocity * 0.3 + corridorStability * 0.3);
  const pulseFrequency = isDormant ? 0 : clamp(activityVelocity * 0.6 + aiThroughput * 0.4);
  const turbulenceLevel = isDormant ? 0 : clamp(riskPressure * 0.5 + (100 - corridorStability) * 0.3 + activityVelocity * 0.2);
  const brightnessModulation = isDormant ? 20 : clamp(20 + readiness * 0.6 + corridorStability * 0.4);

  return {
    readiness,
    riskPressure,
    corridorStability,
    activityVelocity,
    evidenceCoverage,
    aiThroughput,
    reviewVelocity,
    exportVelocity,
    supplierCount,
    plotCount,
    evidenceCount,
    aiJobCount,
    reviewCount,
    auditPackCount,
    exportCount,
    signalTier: tierFor(readiness),
    // Visual system integration signals
    fieldIntensity,
    pulseFrequency,
    turbulenceLevel,
    brightnessModulation,
    isDormant,
  };
}
