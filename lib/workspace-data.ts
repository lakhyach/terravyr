import type { Prisma } from "@prisma/client";
/* eslint-disable @typescript-eslint/no-explicit-any -- plot gfw fields are optional DB columns */
import { cache } from "react";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { getEntitlementState } from "@/lib/entitlements";
import { deriveWorkspaceSignalModel, type WorkspaceSignalModel } from "@/lib/workspace-signal-model";

// Snapshot cache TTL — a safety net only. Correctness comes from the generation
// counter below (incremented on every mutation), not from expiry. Generous TTL
// maximizes hit rate for read-heavy dashboards during quiet (no-mutation) windows.
const WORKSPACE_DATA_TTL_SECONDS = 300;

// Bounded list caps for getWorkspaceData. Headline KPIs (counts, averages,
// summed hectares) are sourced from DB aggregates so they stay exact at any
// scale; only the per-page record LISTS and the in-memory analytics/signal
// charts are bounded to the most-recent N rows. This caps RSC payload size and
// in-memory transform cost regardless of workspace size.
const WORKSPACE_LIST_LIMIT = 500;
const WORKSPACE_REPORT_LIMIT = 200;

function tryGetRedis() {
  try {
    // Lazy import to avoid crashing when REDIS_URL is not set (e.g. during build)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getRedisConnection } = require("@/lib/queue") as { getRedisConnection: () => import("ioredis").default };
    return getRedisConnection();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Race-free, generation-versioned workspace snapshot cache (Enterprise Perf V2)
//
// The previous design DISABLED the read cache because a slow read could write a
// stale value AFTER a concurrent mutation invalidated the cache (read-through
// stampede race). This version makes the cache key carry a per-workspace
// GENERATION counter:
//
//   wsd:gen:{ws}            INCR on every mutation (atomic).
//   wsd:snap:{ws}:{gen}     cached WorkspaceData JSON for that generation.
//
// A read captures the current gen, then reads/writes ONLY that gen's key. A
// mutation INCRs the gen, so any in-flight read that computed under the old gen
// writes to a key that is never read again — stale data can never be served.
// WorkspaceData is already fully JSON-serializable (all dates are ISO strings).
// ---------------------------------------------------------------------------

const WSD_PROFILE = process.env.WSD_PROFILE === "1";

async function readWorkspaceCache(
  workspaceId: string,
): Promise<{ gen: string; data: WorkspaceData | null } | null> {
  const redis = tryGetRedis();
  if (!redis) return null;
  try {
    const gen = (await redis.get(`wsd:gen:${workspaceId}`)) ?? "0";
    const raw = await redis.get(`wsd:snap:${workspaceId}:${gen}`);
    if (!raw) return { gen, data: null };
    return { gen, data: JSON.parse(raw) as WorkspaceData };
  } catch {
    return null;
  }
}

async function writeWorkspaceCache(workspaceId: string, gen: string, data: WorkspaceData): Promise<void> {
  const redis = tryGetRedis();
  if (!redis) return;
  try {
    await redis.set(`wsd:snap:${workspaceId}:${gen}`, JSON.stringify(data), "EX", WORKSPACE_DATA_TTL_SECONDS);
  } catch {
    // Cache write failures are non-fatal
  }
}

export async function invalidateWorkspaceDataCache(workspaceId: string): Promise<void> {
  const redis = tryGetRedis();
  if (!redis) return;
  try {
    // Atomic generation bump — instantly retires every cached snapshot for this
    // workspace. INCR initializes a missing key to 1.
    await redis.incr(`wsd:gen:${workspaceId}`);
  } catch {
    // Cache invalidation failures are non-fatal
  }
}

export type { WorkspaceSignalModel };

export type SupplierRecord = {
  id: string;
  name: string;
  country: string;
  commodity: string;
  status: string;
  risk: string;
  plots: number;
  evidence: number;
  lastUpdate: string;
  createdAt: string;
  updatedAt: string;
};

export type PlotRecord = {
  id: string;
  supplierId: string;
  supplier: string;
  crop: string;
  latitude: number;
  longitude: number;
  hectares: number;
  deforestationRisk: string;
  evidence: string;
  gfwRiskScore?: number | null;
  gfwAlertActive?: boolean;
  gfwAlertType?: string | null;
  gfwLastChecked?: string | null;
  gfwSource?: "gfw_api" | "estimated" | null;
  geojson?: unknown | null;
  calculatedHectares?: number | null;
  createdAt: string;
  updatedAt: string;
};

export type EvidenceRecord = {
  id: string;
  title: string;
  type: string;
  supplier: string;
  supplierId?: string | null;
  status: string;
  confidence: number;
  missing: string[];
  expiresAt?: string | null;
  lifecycleState?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ReportRecord = {
  id: string;
  title: string;
  type: string;
  status: string;
  generatedAt: string;
  evidenceCount: number;
  exportCount: number;
};

export type ActivityRecord = {
  actor: string;
  action: string;
  object: string;
  target: string;
  time: string;
  ip: string;
};

export type NotificationRecord = {
  id: string;
  title: string;
  body: string;
  severity: string;
  time: string;
};

export type UsageSnapshot = {
  aiCreditsUsed: number;
  aiCreditsLimit: number;
  storageUsedGb: number;
  storageLimitGb: number;
  apiCalls: number;
  apiLimit: number;
};

export type AiJobRecord = {
  id: string;
  type: string;
  model: string;
  promptVersion: string;
  status: string;
  confidence: number;
  cost: string;
  duration: string;
  createdAt: string;
  updatedAt: string;
};

export type IntelligenceTimeframe = "7d" | "30d" | "90d" | "12m";

export type TrendPoint = {
  key: string;
  label: string;
  supplierReadiness: number;
  plotReadiness: number;
  evidenceReadiness: number;
  exportReadiness: number;
  evidenceUploaded: number;
  evidenceApproved: number;
  evidenceRejected: number;
  evidencePending: number;
  reportsGenerated: number;
  reportsExported: number;
  aiProcessed: number;
  aiFailed: number;
  aiProcessing: number;
  averageConfidence: number;
  suppliers: number;
  plots: number;
  documents: number;
  reports: number;
  activityVolume: number;
};

export type FunnelStage = {
  label: string;
  value: number;
  detail: string;
};

export type RadarMetric = {
  label: string;
  value: number;
};

export type RiskChange = {
  label: string;
  detail: string;
  time: string;
  direction: "increase" | "decrease" | "new";
  score: number;
};

export type FlowNode = {
  id: string;
  label: string;
  value: number;
};

export type FlowLink = {
  from: string;
  to: string;
  value: number;
};

export type WorkspaceAnalytics = {
  updatedAt: string;
  readinessTrend: Record<IntelligenceTimeframe, TrendPoint[]>;
  evidenceVelocity: Record<IntelligenceTimeframe, TrendPoint[]>;
  workspaceGrowth: Record<IntelligenceTimeframe, TrendPoint[]>;
  supplierFunnel: FunnelStage[];
  auditTimeline: Record<IntelligenceTimeframe, TrendPoint[]>;
  riskChanges: RiskChange[];
  exposureRadar: RadarMetric[];
  aiPerformance: {
    filesProcessed: number;
    successRate: number;
    failures: number;
    averageProcessingHours: number;
    averageConfidence: number;
    statusCounts: Array<{ label: string; value: number }>;
    confidenceDistribution: Array<{ label: string; value: number }>;
  };
  flow: {
    nodes: FlowNode[];
    links: FlowLink[];
  };
  pulse: {
    activityVolume: number;
    evidenceVelocity: number;
    aiUtilization: number;
    readinessMovement: number;
  };
  revenue: {
    planName: string;
    subscriptionStatus: string;
    usagePressure: number;
    projectedOverage: number;
    nextLimit: string;
  };
  roi: {
    hoursSaved: number;
    evidenceProcessed: number;
    auditsAccelerated: number;
    exportPacksDelivered: number;
  };
};

export type TokenRecord = {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsed: string;
  expiresAt: string | null;
  status: string;
  revokedAt: string | null;
};

export type WebhookRecord = {
  id: string;
  url: string;
  events: string[];
  status: string;
  lastDelivery: string;
};

export type ReviewPacketRecord = {
  id: string;
  reportId: string;
  audienceRole: string;
  recipientEmail: string;
  status: string;
  reviewStatus: string;
  decision: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceData = {
  suppliers: SupplierRecord[];
  plots: PlotRecord[];
  documents: EvidenceRecord[];
  reports: ReportRecord[];
  notifications: NotificationRecord[];
  activity: ActivityRecord[];
  aiJobs: AiJobRecord[];
  apiTokens: TokenRecord[];
  webhookEndpoints: WebhookRecord[];
  usage: UsageSnapshot;
  metrics: {
    evidenceAverage: number;
    workspaceReadiness: number;
    supplierCount: number;
    plotCount: number;
    documentCount: number;
    mappedHectares: number;
    auditPackCount: number;
    queueCompletionPct: number;
  };
  reviewPackets: ReviewPacketRecord[];
  workspaceSignalModel: WorkspaceSignalModel;
  analytics: WorkspaceAnalytics;
};

const statusLabels: Record<string, string> = {
  INVITED: "Invited",
  EVIDENCE_READY: "Evidence ready",
  REVIEW_NEEDED: "Review needed",
  BLOCKED: "Blocked",
  UPLOADED: "Uploaded",
  EXTRACTED: "Extracted",
  VALIDATED: "Validated",
  NEEDS_REVIEW: "Needs review",
  REJECTED: "Rejected",
};

function labelStatus(status: string) {
  return statusLabels[status] ?? status;
}

function formatDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

// Human-readable entity (record type) labels — used in activity feed
const ENTITY_LABELS: Record<string, string> = {
  user: "User",
  supplier: "Supplier",
  plot: "Production Plot",
  evidence_document: "Evidence Document",
  report: "Report",
  audit_log: "Audit Record",
  membership: "Team Member",
  invite: "Invitation",
  api_key: "API Key",
  api_token: "API Key",
  webhook_endpoint: "Webhook",
  workspace: "Workspace",
  subscription: "Subscription",
  ai_job: "AI Job",
  notification: "Notification",
  session: "Session",
  supplier_portal: "Supplier Portal",
  supplier_portal_request: "Supplier Portal",
  portal_token: "Supplier Portal",
  upload: "Upload",
};

function humanizeEntity(entity: string): string {
  if (!entity) return "";
  if (ENTITY_LABELS[entity]) return ENTITY_LABELS[entity];
  // Convert snake_case to Title Case
  return entity
    .replace(/_/g, " ")
    .split(" ")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

function relativeTime(value: Date) {
  const minutes = Math.max(1, Math.round((Date.now() - value.getTime()) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function extractMissing(extraction: Prisma.JsonValue | null | undefined) {
  if (!extraction || typeof extraction !== "object" || Array.isArray(extraction)) return [];
  const missing = (extraction as Record<string, unknown>).missingEvidence;
  return Array.isArray(missing) ? missing.filter((item): item is string => typeof item === "string") : [];
}

const timeframeSpecs: Record<IntelligenceTimeframe, { count: number; unit: "day" | "month" }> = {
  "7d": { count: 7, unit: "day" },
  "30d": { count: 30, unit: "day" },
  "90d": { count: 90, unit: "day" },
  "12m": { count: 12, unit: "month" },
};

type AnalyticsSource = {
  suppliers: Array<{
    id: string;
    status: string;
    risk: string;
    evidencePct: number;
    createdAt: Date;
    updatedAt: Date;
    _count: { plots: number };
  }>;
  plots: Array<{
    supplierId: string;
    deforestationRisk: string;
    evidenceStatus: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  documents: Array<{
    supplierId: string | null;
    title: string;
    type: string;
    status: string;
    confidence: number;
    createdAt: Date;
    updatedAt: Date;
  }>;
  reports: Array<{
    status: string;
    createdAt: Date;
    exports: Array<{ createdAt: Date }>;
  }>;
  auditLogs: Array<{
    action: string;
    entity: string;
    metadata: Prisma.JsonValue;
    createdAt: Date;
  }>;
  aiJobs: Array<{
    status: string;
    confidence: number | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  entitlements: Awaited<ReturnType<typeof getEntitlementState>>;
};

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function pointKey(date: Date, unit: "day" | "month") {
  return unit === "month" ? date.toISOString().slice(0, 7) : date.toISOString().slice(0, 10);
}

function pointLabel(date: Date, unit: "day" | "month") {
  return unit === "month"
    ? date.toLocaleDateString("en", { month: "short", year: "2-digit" })
    : date.toLocaleDateString("en", { month: "short", day: "numeric" });
}

function bucketDates(timeframe: IntelligenceTimeframe) {
  const spec = timeframeSpecs[timeframe];
  const now = new Date();
  const start = spec.unit === "month" ? startOfMonth(addMonths(now, -(spec.count - 1))) : startOfDay(addDays(now, -(spec.count - 1)));

  return Array.from({ length: spec.count }, (_, index) => {
    const bucketStart = spec.unit === "month" ? addMonths(start, index) : addDays(start, index);
    const bucketEnd = spec.unit === "month" ? addMonths(bucketStart, 1) : addDays(bucketStart, 1);
    return {
      start: bucketStart,
      end: bucketEnd,
      key: pointKey(bucketStart, spec.unit),
      label: pointLabel(bucketStart, spec.unit),
    };
  });
}

function createdBefore<T extends { createdAt: Date }>(items: T[], date: Date) {
  return items.filter((item) => item.createdAt < date);
}

function createdWithin<T extends { createdAt: Date }>(items: T[], start: Date, end: Date) {
  return items.filter((item) => item.createdAt >= start && item.createdAt < end);
}

function updatedWithin<T extends { updatedAt: Date }>(items: T[], start: Date, end: Date) {
  return items.filter((item) => item.updatedAt >= start && item.updatedAt < end);
}

function average(values: number[]) {
  if (!values.length) return 0;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function calculateWorkspaceReadiness({
  supplierAverage,
  supplierCount,
  plotCount,
  documentCount,
  reportCount,
}: {
  supplierAverage: number;
  supplierCount: number;
  plotCount: number;
  documentCount: number;
  reportCount: number;
}) {
  if (!supplierCount) return 0;
  const plotCoverage = Math.min(100, Math.round((plotCount / supplierCount) * 100));
  const evidenceCoverage = Math.min(100, Math.round((documentCount / supplierCount) * 100));
  const reportCoverage = reportCount ? 100 : 0;

  return Math.max(
    0,
    Math.min(
      100,
      Math.round(supplierAverage * 0.5 + plotCoverage * 0.2 + evidenceCoverage * 0.2 + reportCoverage * 0.1),
    ),
  );
}

export const getWorkspaceReadinessSnapshot = cache(async function getWorkspaceReadinessSnapshot(workspaceId: string) {
  const prisma = getPrisma();
  const [supplierAggregate, plotCount, documentCount, reportCount] = await withDatabaseRetry(
    async () =>
      Promise.all([
        prisma.supplier.aggregate({
          where: { workspaceId },
          _avg: { evidencePct: true },
          _count: { _all: true },
        }),
        prisma.plot.count({ where: { workspaceId } }),
        prisma.evidenceDocument.count({ where: { workspaceId } }),
        prisma.report.count({ where: { workspaceId } }),
      ]),
    { label: "workspace-readiness" },
  );

  const supplierAverage = Math.round(supplierAggregate._avg.evidencePct ?? 0);
  const supplierCount = supplierAggregate._count._all;

  return {
    readiness: calculateWorkspaceReadiness({
      supplierAverage,
      supplierCount,
      plotCount,
      documentCount,
      reportCount,
    }),
    supplierAverage,
    supplierCount,
    plotCount,
    documentCount,
    reportCount,
  };
});

export const getWorkspaceSignalSnapshot = cache(async function getWorkspaceSignalSnapshot(workspaceId: string) {
  const prisma = getPrisma();
  const { suppliers, plots, documents, reports, reviewPackets, aiJobs, auditLogs } = await withDatabaseRetry(
    async () => {
      const [suppliers, plots, documents, reports, reviewPackets, aiJobs, auditLogs] = await Promise.all([
        prisma.supplier.findMany({
          where: { workspaceId },
          select: { evidencePct: true, risk: true, createdAt: true, updatedAt: true },
          take: 400,
        }),
        prisma.plot.findMany({
          where: { workspaceId },
          select: { deforestationRisk: true, evidenceStatus: true, hectares: true, createdAt: true, updatedAt: true },
          take: 400,
        }),
        prisma.evidenceDocument.findMany({
          where: { workspaceId },
          select: { status: true, confidence: true, createdAt: true, updatedAt: true },
          take: 400,
        }),
        prisma.report.findMany({
          where: { workspaceId },
          select: { status: true, createdAt: true, exports: { select: { createdAt: true } } },
          take: 200,
        }),
        prisma.reviewPacket.findMany({
          where: { workspaceId },
          select: { status: true, reviewStatus: true, decision: true, createdAt: true, updatedAt: true },
          take: 200,
        }),
        prisma.aiJob.findMany({
          where: { workspaceId },
          select: { status: true, confidence: true, createdAt: true, updatedAt: true },
          take: 200,
        }),
        prisma.auditLog.findMany({
          where: { workspaceId },
          select: { action: true, entity: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 200,
        }),
      ]);

      return { suppliers, plots, documents, reports, reviewPackets, aiJobs, auditLogs };
    },
    { label: "workspace-signal" },
  );

  const evidenceAverage = Math.round(
    suppliers.length ? suppliers.reduce((sum, supplier) => sum + supplier.evidencePct, 0) / suppliers.length : 0,
  );

  return deriveWorkspaceSignalModel({
    readiness: calculateWorkspaceReadiness({
      supplierAverage: evidenceAverage,
      supplierCount: suppliers.length,
      plotCount: plots.length,
      documentCount: documents.length,
      reportCount: reports.length,
    }),
    suppliers,
    plots,
    documents,
    reports,
    reviewPackets,
    aiJobs,
    auditLogs,
  });
});

function riskReadiness(risk: string) {
  const normalized = risk.toLowerCase();
  if (normalized.includes("high")) return 28;
  if (normalized.includes("medium")) return 58;
  if (normalized.includes("unassessed")) return 42;
  return 92;
}

function evidenceStatusReady(status: string) {
  return ["VALIDATED", "EXTRACTED"].includes(status);
}

function buildSeries(source: AnalyticsSource, timeframe: IntelligenceTimeframe): TrendPoint[] {
  return bucketDates(timeframe).map((bucket) => {
    const suppliersToDate = createdBefore(source.suppliers, bucket.end);
    const plotsToDate = createdBefore(source.plots, bucket.end);
    const documentsToDate = createdBefore(source.documents, bucket.end);
    const reportsToDate = createdBefore(source.reports, bucket.end);
    const evidenceInBucket = createdWithin(source.documents, bucket.start, bucket.end);
    const reportsInBucket = createdWithin(source.reports, bucket.start, bucket.end);
    const aiUpdatedInBucket = updatedWithin(source.aiJobs, bucket.start, bucket.end);
    const activityInBucket = createdWithin(source.auditLogs, bucket.start, bucket.end);
    const exportedInBucket = source.reports.flatMap((report) => report.exports).filter((record) => record.createdAt >= bucket.start && record.createdAt < bucket.end);

    const plotReadiness = plotsToDate.length
      ? average(plotsToDate.map((plot) => riskReadiness(plot.deforestationRisk)))
      : 0;
    const evidenceReadiness = documentsToDate.length
      ? Math.round((documentsToDate.filter((document) => evidenceStatusReady(document.status)).length / documentsToDate.length) * 100)
      : 0;
    const exportReadiness = reportsToDate.length
      ? Math.round((reportsToDate.filter((report) => report.exports.length > 0 || report.status.toLowerCase().includes("export")).length / reportsToDate.length) * 100)
      : 0;
    const completedAi = aiUpdatedInBucket.filter((job) => job.status === "completed");

    return {
      key: bucket.key,
      label: bucket.label,
      supplierReadiness: average(suppliersToDate.map((supplier) => supplier.evidencePct)),
      plotReadiness,
      evidenceReadiness,
      exportReadiness,
      evidenceUploaded: evidenceInBucket.length,
      evidenceApproved: evidenceInBucket.filter((document) => ["VALIDATED", "EXTRACTED"].includes(document.status)).length,
      evidenceRejected: evidenceInBucket.filter((document) => document.status === "REJECTED").length,
      evidencePending: evidenceInBucket.filter((document) => ["UPLOADED", "NEEDS_REVIEW"].includes(document.status)).length,
      reportsGenerated: reportsInBucket.length,
      reportsExported: exportedInBucket.length,
      aiProcessed: completedAi.length,
      aiFailed: aiUpdatedInBucket.filter((job) => job.status === "failed").length,
      aiProcessing: aiUpdatedInBucket.filter((job) => ["pending", "processing"].includes(job.status)).length,
      averageConfidence: average(completedAi.map((job) => job.confidence ?? 0).filter(Boolean)),
      suppliers: suppliersToDate.length,
      plots: plotsToDate.length,
      documents: documentsToDate.length,
      reports: reportsToDate.length,
      activityVolume: activityInBucket.length,
    };
  });
}

function buildSupplierFunnel(source: AnalyticsSource): FunnelStage[] {
  const suppliersWithPlots = new Set(source.plots.map((plot) => plot.supplierId));
  const suppliersWithDocuments = new Set(source.documents.map((document) => document.supplierId).filter(Boolean));
  const validatedSuppliers = source.suppliers.filter((supplier) => supplier.evidencePct >= 75 || supplier.status === "EVIDENCE_READY");
  const exportReadySuppliers = source.suppliers.filter(
    (supplier) => supplier.evidencePct >= 85 && suppliersWithPlots.has(supplier.id) && suppliersWithDocuments.has(supplier.id),
  );

  return [
    { label: "Invited", value: source.suppliers.filter((supplier) => supplier.status === "INVITED").length, detail: "Supplier records awaiting completion" },
    { label: "Registered", value: source.suppliers.length, detail: "Persistent suppliers in this workspace" },
    { label: "Submitted data", value: suppliersWithPlots.size, detail: "Suppliers connected to geolocated plots" },
    { label: "Submitted evidence", value: suppliersWithDocuments.size, detail: "Suppliers with uploaded or extracted evidence" },
    { label: "Validated", value: validatedSuppliers.length, detail: "Suppliers above reviewer readiness threshold" },
    { label: "Export ready", value: exportReadySuppliers.length, detail: "Suppliers eligible for buyer-ready packs" },
  ];
}

function buildRiskChanges(source: AnalyticsSource): RiskChange[] {
  const riskChanges = [
    ...source.plots
      .filter((plot) => !["Low", "Unassessed"].includes(plot.deforestationRisk))
      .map((plot) => ({
        label: `${plot.deforestationRisk} plot risk`,
        detail: plot.evidenceStatus,
        time: formatDate(plot.updatedAt),
        direction: plot.deforestationRisk.toLowerCase().includes("high") ? "increase" : "new",
        score: 100 - riskReadiness(plot.deforestationRisk),
      }) satisfies RiskChange),
    ...source.documents
      .filter((document) => document.status === "REJECTED" || document.status === "NEEDS_REVIEW")
      .map((document) => ({
        label: document.status === "REJECTED" ? "Evidence rejected" : "Evidence needs review",
        detail: `${document.confidence}% extraction confidence`,
        time: formatDate(document.updatedAt),
        direction: document.status === "REJECTED" ? "increase" : "new",
        score: document.status === "REJECTED" ? 82 : 48,
      }) satisfies RiskChange),
  ].sort((a, b) => b.time.localeCompare(a.time));

  return riskChanges.slice(0, 8);
}

function buildExposureRadar(source: AnalyticsSource): RadarMetric[] {
  const legalDocs = source.documents.filter((document) => document.status === "VALIDATED" || document.status === "EXTRACTED");
  const exportedReports = source.reports.filter((report) => report.exports.length > 0);
  const transportDocs = source.documents.filter((document) => {
    const haystack = `${document.title} ${document.type} ${document.status}`.toLowerCase();
    return /transport|shipment|invoice|delivery|export|bill|packing/.test(haystack);
  });
  const buyerEvents = source.auditLogs.filter((log) => {
    const haystack = `${log.action} ${log.entity} ${JSON.stringify(log.metadata ?? {})}`.toLowerCase();
    return /buyer|review|approval|packet|share/.test(haystack);
  });

  return [
    { label: "Legality", value: source.documents.length ? Math.round((legalDocs.length / source.documents.length) * 100) : 0 },
    { label: "Geolocation", value: source.plots.length ? average(source.plots.map((plot) => riskReadiness(plot.deforestationRisk))) : 0 },
    { label: "Evidence", value: average(source.documents.map((document) => document.confidence)) },
    { label: "Transport", value: source.documents.length ? Math.round((transportDocs.length / source.documents.length) * 100) : 0 },
    { label: "Audit", value: source.documents.length ? Math.round((source.reports.length / Math.max(source.documents.length, 1)) * 100) : 0 },
    { label: "Buyer", value: source.reports.length ? Math.round((Math.min(buyerEvents.length + exportedReports.length, source.reports.length) / source.reports.length) * 100) : 0 },
  ];
}

function buildAiPerformance(source: AnalyticsSource): WorkspaceAnalytics["aiPerformance"] {
  const completed = source.aiJobs.filter((job) => job.status === "completed");
  const failed = source.aiJobs.filter((job) => job.status === "failed");
  const confidenceValues = source.aiJobs.map((job) => job.confidence ?? 0).filter(Boolean);
  const processingHours = completed.map((job) => Math.max(0, job.updatedAt.getTime() - job.createdAt.getTime()) / 36e5);
  const buckets = [
    { label: "0-49", min: 0, max: 49 },
    { label: "50-69", min: 50, max: 69 },
    { label: "70-89", min: 70, max: 89 },
    { label: "90-100", min: 90, max: 100 },
  ];

  return {
    filesProcessed: completed.length,
    successRate: source.aiJobs.length ? Math.round((completed.length / source.aiJobs.length) * 100) : 0,
    failures: failed.length,
    averageProcessingHours: processingHours.length ? Math.round((processingHours.reduce((sum, value) => sum + value, 0) / processingHours.length) * 10) / 10 : 0,
    averageConfidence: average(confidenceValues),
    statusCounts: ["pending", "processing", "completed", "failed"].map((status) => ({
      label: status,
      value: source.aiJobs.filter((job) => job.status === status).length,
    })),
    confidenceDistribution: buckets.map((bucket) => ({
      label: bucket.label,
      value: confidenceValues.filter((confidence) => confidence >= bucket.min && confidence <= bucket.max).length,
    })),
  };
}

function buildFlow(source: AnalyticsSource): WorkspaceAnalytics["flow"] {
  const auditPacks = source.reports.length;
  const exports = source.reports.reduce((sum, report) => sum + report.exports.length, 0);

  return {
    nodes: [
      { id: "supplier", label: "Supplier", value: source.suppliers.length },
      { id: "plot", label: "Plot", value: source.plots.length },
      { id: "evidence", label: "Evidence", value: source.documents.length },
      { id: "audit", label: "Audit", value: auditPacks },
      { id: "buyer", label: "Buyer", value: source.auditLogs.filter((log) => /buyer|review/i.test(log.action)).length },
      { id: "export", label: "Export", value: exports },
    ],
    links: [
      { from: "supplier", to: "plot", value: Math.min(source.suppliers.length, source.plots.length) },
      { from: "plot", to: "evidence", value: Math.min(source.plots.length, source.documents.length) },
      { from: "evidence", to: "audit", value: Math.min(source.documents.length, auditPacks) },
      { from: "audit", to: "buyer", value: auditPacks },
      { from: "buyer", to: "export", value: exports },
    ],
  };
}

function buildAnalytics(source: AnalyticsSource): WorkspaceAnalytics {
  const readinessTrend = {
    "7d": buildSeries(source, "7d"),
    "30d": buildSeries(source, "30d"),
    "90d": buildSeries(source, "90d"),
    "12m": buildSeries(source, "12m"),
  };
  const latest = readinessTrend["30d"].at(-1);
  const previous = readinessTrend["30d"].at(-2);
  const rawUsageValues = [
    source.entitlements.usage.suppliers / Math.max(source.entitlements.limits.suppliers, 1),
    source.entitlements.usage.plots / Math.max(source.entitlements.limits.plots, 1),
    source.entitlements.usage.documents / Math.max(source.entitlements.limits.documents, 1),
    source.entitlements.usage.exportsMonthly / Math.max(source.entitlements.limits.exportsMonthly, 1),
    source.entitlements.usage.aiCreditsMonthly / Math.max(source.entitlements.limits.aiCreditsMonthly, 1),
  ];
  const currentUsageValues = rawUsageValues.map((value) => Math.max(0, Math.min(1, value)));
  const usagePressure = Math.round(Math.max(...currentUsageValues, 0) * 100);
  const projectedOverage = Math.max(0, Math.round((Math.max(...rawUsageValues, 0) - 1) * 100));

  return {
    updatedAt: new Date().toISOString(),
    readinessTrend,
    evidenceVelocity: readinessTrend,
    workspaceGrowth: readinessTrend,
    auditTimeline: readinessTrend,
    supplierFunnel: buildSupplierFunnel(source),
    riskChanges: buildRiskChanges(source),
    exposureRadar: buildExposureRadar(source),
    aiPerformance: buildAiPerformance(source),
    flow: buildFlow(source),
    pulse: {
      activityVolume: source.auditLogs.filter((log) => Date.now() - log.createdAt.getTime() <= 7 * 864e5).length,
      evidenceVelocity: readinessTrend["7d"].reduce((sum, point) => sum + point.evidenceUploaded, 0),
      aiUtilization: Math.round((source.entitlements.usage.aiCreditsMonthly / Math.max(source.entitlements.limits.aiCreditsMonthly, 1)) * 100),
      readinessMovement: latest && previous ? latest.supplierReadiness - previous.supplierReadiness : 0,
    },
    revenue: {
      planName: source.entitlements.planName,
      subscriptionStatus: source.entitlements.subscriptionStatus,
      usagePressure,
      projectedOverage,
      nextLimit: usagePressure >= 80 ? "Plan expansion review" : "Within active limits",
    },
    roi: {
      hoursSaved: Math.round(source.documents.length * 0.5 + source.reports.length * 2 + source.aiJobs.filter((job) => job.status === "completed").length * 0.25),
      evidenceProcessed: source.documents.length,
      auditsAccelerated: source.reports.length,
      exportPacksDelivered: source.reports.reduce((sum, report) => sum + report.exports.length, 0),
    },
  };
}

export const getWorkspaceData = cache(async function getWorkspaceData(workspaceId: string): Promise<WorkspaceData> {
  const __profile = WSD_PROFILE;
  const __t0 = __profile ? Date.now() : 0;

  // Generation-versioned cache read. Capture `gen` even on a miss so the write
  // at the end stores under the same generation we read (race-free).
  const cacheEntry = await readWorkspaceCache(workspaceId);
  if (cacheEntry?.data) {
    if (__profile) console.log(`[WSD-PROFILE] CACHE HIT ws=${workspaceId} gen=${cacheEntry.gen} took=${Date.now() - __t0}ms`);
    return cacheEntry.data;
  }
  const cacheGen = cacheEntry?.gen ?? null;

  const prisma = getPrisma();
  const {
    suppliers,
    plots,
    documents,
    reports,
    notifications,
    auditLogs,
    aiJobs,
    apiKeys,
    webhooks,
    entitlements,
    reviewPackets,
    supplierAggregate,
    plotAggregate,
    supplierCountExact,
    plotCountExact,
    documentCountExact,
    reportCountExact,
  } = await withDatabaseRetry(
    async () => {
      const [
        suppliers,
        plots,
        documents,
        reports,
        notifications,
        auditLogs,
        aiJobs,
        apiKeys,
        webhooks,
        entitlements,
        reviewPackets,
        supplierAggregate,
        plotAggregate,
        documentCountExact,
        reportCountExact,
      ] = await Promise.all([
        prisma.supplier.findMany({
          where: { workspaceId },
          include: { _count: { select: { plots: true } } },
          orderBy: { updatedAt: "desc" },
          take: WORKSPACE_LIST_LIMIT,
        }),
        prisma.plot.findMany({
          where: { workspaceId },
          include: { supplier: { select: { name: true } } },
          orderBy: { updatedAt: "desc" },
          take: WORKSPACE_LIST_LIMIT,
        }),
        prisma.evidenceDocument.findMany({
          where: { workspaceId },
          include: { supplier: { select: { name: true } } },
          orderBy: { updatedAt: "desc" },
          take: WORKSPACE_LIST_LIMIT,
        }),
        prisma.report.findMany({
          where: { workspaceId },
          include: { exports: true },
          orderBy: { createdAt: "desc" },
          take: WORKSPACE_REPORT_LIMIT,
        }),
        prisma.notification.findMany({
          where: { workspaceId },
          orderBy: { createdAt: "desc" },
          take: 12,
        }),
        prisma.auditLog.findMany({
          where: { workspaceId },
          include: { user: true },
          orderBy: { createdAt: "desc" },
          take: 40,
        }),
        prisma.aiJob.findMany({
          where: { workspaceId },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        prisma.apiKey.findMany({
          where: { workspaceId },
          orderBy: { createdAt: "desc" },
        }),
        prisma.webhookEndpoint.findMany({
          where: { workspaceId },
          orderBy: { createdAt: "desc" },
        }),
        getEntitlementState(workspaceId),
        prisma.reviewPacket.findMany({
          where: { workspaceId },
          orderBy: { updatedAt: "desc" },
          take: 100,
        }),
        // Aggregate queries — exact KPIs that do not depend on the bounded lists.
        prisma.supplier.aggregate({
          where: { workspaceId },
          _avg: { evidencePct: true },
          _count: { _all: true },
        }),
        prisma.plot.aggregate({
          where: { workspaceId },
          _sum: { hectares: true },
          _count: { _all: true },
        }),
        prisma.evidenceDocument.count({ where: { workspaceId } }),
        prisma.report.count({ where: { workspaceId } }),
      ]);

      return {
        suppliers,
        plots,
        documents,
        reports,
        notifications,
        auditLogs,
        aiJobs,
        apiKeys,
        webhooks,
        entitlements,
        reviewPackets,
        supplierAggregate,
        plotAggregate,
        supplierCountExact: supplierAggregate._count._all,
        plotCountExact: plotAggregate._count._all,
        documentCountExact,
        reportCountExact,
      };
    },
    { label: "workspace-data" },
  );

  const __tDb = __profile ? Date.now() : 0;
  const completedJobs = aiJobs.filter((job) => job.status === "completed").length;
  const queueCompletionPct = aiJobs.length ? Math.round((completedJobs / aiJobs.length) * 1000) / 10 : 0;

  // Exact KPIs from DB aggregates — independent of the bounded record lists above.
  const supplierCount = supplierCountExact;
  const plotCount = plotCountExact;
  const documentCount = documentCountExact;
  const reportCount = reportCountExact;
  const evidenceAverage = Math.round(supplierAggregate._avg.evidencePct ?? 0);
  const mappedHectares = Math.round(plotAggregate._sum.hectares ?? 0);
  const workspaceReadiness = calculateWorkspaceReadiness({
    supplierAverage: evidenceAverage,
    supplierCount,
    plotCount,
    documentCount,
    reportCount,
  });

  // Analytics + signal model operate on the bounded "recent N" record lists.
  // These power dashboard charts/visuals (trends, funnels, signal field) and
  // reflect recent activity; the exact headline KPIs above come from aggregates.
  const analytics = buildAnalytics({
    suppliers,
    plots,
    documents,
    reports,
    auditLogs,
    aiJobs,
    entitlements,
  });
  const workspaceSignalModel = deriveWorkspaceSignalModel({
    readiness: workspaceReadiness,
    suppliers,
    plots,
    documents,
    reports,
    reviewPackets,
    aiJobs,
    auditLogs,
  });

  const result: WorkspaceData = {
    suppliers: suppliers.map((supplier) => ({
      id: supplier.id,
      name: supplier.name,
      country: supplier.country,
      commodity: supplier.commodity,
      status: labelStatus(supplier.status),
      risk: supplier.risk,
      plots: supplier._count.plots,
      evidence: supplier.evidencePct,
      lastUpdate: formatDate(supplier.updatedAt),
      createdAt: supplier.createdAt.toISOString(),
      updatedAt: supplier.updatedAt.toISOString(),
    })),
    plots: plots.map((plot) => ({
      id: plot.id,
      supplierId: plot.supplierId,
      supplier: plot.supplier.name,
      crop: plot.crop,
      latitude: plot.latitude,
      longitude: plot.longitude,
      hectares: plot.hectares,
      deforestationRisk: plot.deforestationRisk,
      evidence: plot.evidenceStatus,
      gfwRiskScore: (plot as any).gfwRiskScore ?? null,
      gfwAlertActive: (plot as any).gfwAlertActive ?? false,
      gfwAlertType: (plot as any).gfwAlertType ?? null,
      gfwLastChecked: (plot as any).gfwLastChecked ? (plot as any).gfwLastChecked.toISOString() : null,
      gfwSource: (plot as any).gfwLastChecked ? "gfw_api" as const : "estimated" as const,
      geojson: (plot as any).geojson ?? null,
      calculatedHectares: (plot as any).calculatedHectares ?? null,
      createdAt: plot.createdAt.toISOString(),
      updatedAt: plot.updatedAt.toISOString(),
    })),
    documents: documents.map((document) => ({
      id: document.id,
      title: document.title,
      type: document.type,
      supplier: document.supplier?.name ?? "Unassigned",
      status: labelStatus(document.status),
      confidence: document.confidence,
      missing: extractMissing(document.extraction),
      createdAt: document.createdAt.toISOString(),
      updatedAt: document.updatedAt.toISOString(),
    })),
    reports: reports.map((report) => ({
      id: report.id,
      title: report.title,
      type: report.type,
      status: report.status,
      generatedAt: formatDate(report.createdAt),
      evidenceCount:
        typeof report.payload === "object" &&
        report.payload !== null &&
        !Array.isArray(report.payload) &&
        typeof (report.payload as Record<string, unknown>).evidenceCount === "number"
          ? ((report.payload as Record<string, number>).evidenceCount ?? 0)
          : documentCount,
      exportCount: report.exports.length,
    })),
    notifications: notifications.map((notification) => ({
      id: notification.id,
      title: notification.title,
      body: notification.body,
      severity: notification.read ? "info" : "active",
      time: relativeTime(notification.createdAt),
    })),
    activity: auditLogs.map((event) => {
      const meta = typeof event.metadata === "object" && event.metadata !== null && !Array.isArray(event.metadata)
        ? event.metadata as Record<string, unknown>
        : {};
      // Build a human-readable target: prefer explicit target in metadata,
      // then fall back to a humanized entity name (never show raw DB identifiers)
      const rawTarget = String(meta.target ?? event.entity ?? "");
      const target = rawTarget === event.entity && rawTarget
        ? humanizeEntity(rawTarget)
        : rawTarget;
      return {
        actor: event.user?.name || event.user?.email || "System",
        action: event.action,
        object: humanizeEntity(event.entity),
        target,
        time: event.createdAt.toISOString(),
        ip: String(meta.ip ?? "server"),
      };
    }),
    aiJobs: aiJobs.map((job) => ({
      id: job.id,
      type: job.type.replaceAll("_", " "),
      model: "Terravyr AI",
      promptVersion: job.promptVersion,
      status: job.status,
      confidence: job.confidence ?? 0,
      cost: `$${(job.costCents / 100).toFixed(2)}`,
      duration: relativeTime(job.updatedAt),
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    })),
    apiTokens: apiKeys.map((token) => ({
      id: token.id,
      name: token.name,
      prefix: token.prefix,
      scopes: token.scopes,
      lastUsed: token.lastUsedAt ? token.lastUsedAt.toISOString() : "Never",
      expiresAt: token.expiresAt ? token.expiresAt.toISOString() : null,
      status: token.revokedAt ? "revoked" : "active",
      revokedAt: token.revokedAt ? token.revokedAt.toISOString() : null,
    })),
    webhookEndpoints: webhooks.map((webhook) => ({
      id: webhook.id,
      url: webhook.url,
      events: webhook.events,
      status: webhook.status,
      lastDelivery: webhook.lastDeliveryAt ? webhook.lastDeliveryAt.toISOString() : "Never",
    })),
    usage: {
      aiCreditsUsed: entitlements.usage.aiCreditsMonthly,
      aiCreditsLimit: entitlements.limits.aiCreditsMonthly,
      storageUsedGb: Math.round((entitlements.usage.storageMb / 1024) * 10) / 10,
      storageLimitGb: entitlements.limits.storageGb,
      apiCalls: entitlements.usage.apiCallsMonthly,
      apiLimit: entitlements.limits.apiCallsMonthly,
    },
    metrics: {
      evidenceAverage,
      workspaceReadiness,
      supplierCount,
      plotCount,
      documentCount,
      mappedHectares,
      auditPackCount: reportCount,
      queueCompletionPct,
    },
    reviewPackets: reviewPackets.map((packet) => ({
      id: packet.id,
      reportId: packet.reportId,
      audienceRole: packet.audienceRole,
      recipientEmail: packet.recipientEmail,
      status: packet.status,
      reviewStatus: packet.reviewStatus,
      decision: packet.decision,
      createdAt: packet.createdAt.toISOString(),
      updatedAt: packet.updatedAt.toISOString(),
    })),
    workspaceSignalModel,
    analytics,
  };

  if (__profile) {
    const __tEnd = Date.now();
    console.log(
      `[WSD-PROFILE] CACHE MISS ws=${workspaceId} gen=${cacheGen ?? "n/a"} db=${__tDb - __t0}ms compute+serialize=${__tEnd - __tDb}ms total=${__tEnd - __t0}ms ` +
        `rows{sup:${suppliers.length},plot:${plots.length},doc:${documents.length},rep:${reports.length}} ` +
        `counts{sup:${supplierCount},plot:${plotCount},doc:${documentCount},rep:${reportCount}}`,
    );
  }
  // Write under the generation we captured at read time (race-free).
  if (cacheGen !== null) void writeWorkspaceCache(workspaceId, cacheGen, result);
  return result;
});
