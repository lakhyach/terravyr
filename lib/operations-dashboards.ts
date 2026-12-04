import { cache } from "react";
import { getPrisma } from "@/lib/db";

export type SupplierCompletionRow = {
  supplierId: string;
  supplierName: string;
  country: string;
  commodity: string;
  risk: string;
  status: string;
  evidencePct: number;
  plotCount: number;
  documentCount: number;
  openPortalRequests: number;
  overduePortalRequests: number;
  lastUpdated: string;
};

export const getSupplierCompletion = cache(async function getSupplierCompletion(workspaceId: string): Promise<{
  rows: SupplierCompletionRow[];
  totals: {
    suppliers: number;
    averageCompletion: number;
    overdueRequests: number;
    highRisk: number;
  };
}> {
  const prisma = getPrisma();
  const now = new Date();
  const [suppliers, plots, documents, portals] = await Promise.all([
    prisma.supplier.findMany({ where: { workspaceId }, orderBy: { updatedAt: "desc" } }),
    prisma.plot.findMany({ where: { workspaceId }, select: { supplierId: true } }),
    prisma.evidenceDocument.findMany({ where: { workspaceId }, select: { supplierId: true } }),
    prisma.supplierPortalRequest.findMany({
      where: { workspaceId, status: { in: ["pending", "submitted"] } },
      select: { supplierId: true, status: true, expiresAt: true },
    }),
  ]);

  const plotCountBySupplier = new Map<string, number>();
  plots.forEach((plot) => plotCountBySupplier.set(plot.supplierId, (plotCountBySupplier.get(plot.supplierId) ?? 0) + 1));
  const documentCountBySupplier = new Map<string, number>();
  documents.forEach((doc) => {
    if (!doc.supplierId) return;
    documentCountBySupplier.set(doc.supplierId, (documentCountBySupplier.get(doc.supplierId) ?? 0) + 1);
  });

  const rows: SupplierCompletionRow[] = suppliers.map((supplier) => {
    const openPortals = portals.filter((p) => p.supplierId === supplier.id);
    const overduePortals = openPortals.filter((p) => p.expiresAt < now);
    return {
      supplierId: supplier.id,
      supplierName: supplier.name,
      country: supplier.country,
      commodity: supplier.commodity,
      risk: supplier.risk,
      status: supplier.status,
      evidencePct: supplier.evidencePct,
      plotCount: plotCountBySupplier.get(supplier.id) ?? 0,
      documentCount: documentCountBySupplier.get(supplier.id) ?? 0,
      openPortalRequests: openPortals.length,
      overduePortalRequests: overduePortals.length,
      lastUpdated: supplier.updatedAt.toISOString(),
    };
  });

  const averageCompletion = rows.length ? Math.round(rows.reduce((sum, row) => sum + row.evidencePct, 0) / rows.length) : 0;
  const overdueRequests = portals.filter((p) => p.status !== "submitted" && p.expiresAt < now).length;
  const highRisk = rows.filter((r) => r.risk.toLowerCase().includes("high")).length;

  return {
    rows,
    totals: {
      suppliers: rows.length,
      averageCompletion,
      overdueRequests,
      highRisk,
    },
  };
});

export type CollaborationRow = {
  packetId: string;
  title: string;
  recipientEmail: string;
  audienceRole: string;
  status: string;
  reviewStatus: string;
  decision: string | null;
  createdAt: string;
  submittedAt: string | null;
  expiresAt: string;
  commentCount: number;
  historyCount: number;
};

export const getBuyerCollaboration = cache(async function getBuyerCollaboration(workspaceId: string): Promise<{
  rows: CollaborationRow[];
  totals: {
    active: number;
    awaitingDecision: number;
    completed: number;
    overdue: number;
  };
}> {
  const prisma = getPrisma();
  const now = new Date();
  const [packets, commentCounts, eventCounts] = await Promise.all([
    prisma.reviewPacket.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.reviewPacketComment.groupBy({ by: ["packetId"], _count: { _all: true } }),
    prisma.reviewPacketEvent.groupBy({ by: ["packetId"], _count: { _all: true } }),
  ]);
  const commentMap = new Map(commentCounts.map((row) => [row.packetId, row._count._all]));
  const eventMap = new Map(eventCounts.map((row) => [row.packetId, row._count._all]));

  const rows: CollaborationRow[] = packets.map((p) => ({
    packetId: p.id,
    title: p.title,
    recipientEmail: p.recipientEmail,
    audienceRole: p.audienceRole,
    status: p.status,
    reviewStatus: p.reviewStatus,
    decision: p.decision,
    createdAt: p.createdAt.toISOString(),
    submittedAt: p.submittedAt?.toISOString() ?? null,
    expiresAt: p.expiresAt.toISOString(),
    commentCount: commentMap.get(p.id) ?? 0,
    historyCount: eventMap.get(p.id) ?? 0,
  }));

  const active = rows.filter((row) => row.status === "active" && row.reviewStatus !== "submitted").length;
  const awaitingDecision = rows.filter((row) => row.reviewStatus === "submitted").length;
  const completed = rows.filter((row) => row.reviewStatus === "submitted").length;
  const overdue = rows.filter((row) => row.status === "active" && new Date(row.expiresAt).getTime() < now.getTime()).length;

  return {
    rows,
    totals: { active, awaitingDecision, completed, overdue },
  };
});

export type ComplianceDeadline = {
  label: string;
  dueAt: string;
  status: "pending" | "completed" | "overdue";
};

export const getComplianceCommandCenter = cache(async function getComplianceCommandCenter(workspaceId: string): Promise<{
  deadlines: ComplianceDeadline[];
  totals: {
    evidenceGaps: number;
    exportReadiness: number;
    auditReadiness: number;
    upcomingDeadlines: number;
  };
}> {
  const prisma = getPrisma();
  const now = new Date();
  const [suppliers, plots, documents, reports, portals] = await Promise.all([
    prisma.supplier.findMany({ where: { workspaceId }, select: { id: true, evidencePct: true, risk: true, updatedAt: true } }),
    prisma.plot.findMany({ where: { workspaceId }, select: { deforestationRisk: true } }),
    prisma.evidenceDocument.findMany({ where: { workspaceId }, select: { status: true } }),
    prisma.report.findMany({ where: { workspaceId }, select: { createdAt: true, status: true }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.supplierPortalRequest.findMany({ where: { workspaceId }, select: { status: true, expiresAt: true } }),
  ]);
  void plots;

  const totalSuppliers = suppliers.length;
  const averageEvidence = totalSuppliers ? Math.round(suppliers.reduce((sum, s) => sum + s.evidencePct, 0) / totalSuppliers) : 0;
  const evidenceGaps = suppliers.filter((s) => s.evidencePct < 60).length;
  const needsReview = documents.filter((d) => d.status === "NEEDS_REVIEW").length;
  const latestReport = reports[0]?.createdAt ?? null;

  const exportReadiness = Math.max(0, Math.min(100, Math.round(averageEvidence * 0.7 + (latestReport ? 30 : 0))));
  const auditReadiness = Math.max(0, Math.min(100, Math.round(Math.max(0, 100 - needsReview * 10) * 0.6 + averageEvidence * 0.4)));

  const deadlines: ComplianceDeadline[] = [];
  portals
    .filter((p) => p.status !== "submitted")
    .forEach((p) => deadlines.push({
      label: "Supplier evidence request",
      dueAt: p.expiresAt.toISOString(),
      status: p.expiresAt < now ? "overdue" : "pending",
    }));
  reports
    .filter((r) => r.status !== "generated")
    .forEach((r) => deadlines.push({
      label: "Report status",
      dueAt: r.createdAt.toISOString(),
      status: r.createdAt < new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) ? "overdue" : "pending",
    }));

  const upcomingDeadlines = deadlines.filter((d) => d.status !== "completed").length;

  return {
    deadlines,
    totals: {
      evidenceGaps: evidenceGaps + needsReview,
      exportReadiness,
      auditReadiness,
      upcomingDeadlines,
    },
  };
});