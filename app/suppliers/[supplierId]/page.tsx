import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { SupplierWorkspace } from "@/components/saas/SupplierWorkspace";
import { SupplierIntelligencePanel } from "@/components/saas/SupplierIntelligencePanel";
import { buildSupplierIntelligence } from "@/lib/supplier-intelligence";
import { getPrisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ supplierId: string }>;
}): Promise<Metadata> {
  const { supplierId } = await params;
  const user = await requireUser();
  const prisma = getPrisma();
  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, workspaceId: user.workspaceId },
    select: { name: true, country: true, commodity: true },
  });
  if (!supplier) return { title: "Supplier not found" };
  return {
    title: `${supplier.name} — Supplier`,
    description: `${supplier.commodity} supplier from ${supplier.country}. Manage evidence, plots, portal requests, and compliance status.`,
    robots: { index: false, follow: false },
  };
}

export default async function SupplierDetailPage({
  params,
}: {
  params: Promise<{ supplierId: string }>;
}) {
  const { supplierId } = await params;
  const user = await requireUser();
  const prisma = getPrisma();

  const [supplier, plots, documents, portalRequests, auditLogs] = await Promise.all([
    prisma.supplier.findFirst({
      where: { id: supplierId, workspaceId: user.workspaceId },
    }),
    prisma.plot.findMany({
      where: { supplierId, workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.evidenceDocument.findMany({
      where: { supplierId, workspaceId: user.workspaceId },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.supplierPortalRequest.findMany({
      where: { supplierId, workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.auditLog.findMany({
      where: {
        workspaceId: user.workspaceId,
        metadata: { path: ["supplierId"], equals: supplierId },
      },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  if (!supplier) notFound();

  // V7 Supplier Intelligence — composed from real documents, risk model, evidence engine.
  function parseMissing(extraction: unknown): string[] {
    if (!extraction || typeof extraction !== "object" || Array.isArray(extraction)) return [];
    const m = (extraction as Record<string, unknown>).missingEvidence;
    return Array.isArray(m) ? m.filter((x): x is string => typeof x === "string") : [];
  }
  const supplierIntelligence = buildSupplierIntelligence({
    supplier: {
      id: supplier.id,
      name: supplier.name,
      country: supplier.country,
      commodity: supplier.commodity,
      evidence: supplier.evidencePct,
      plots: plots.length,
      risk: supplier.risk,
      status: supplier.status,
    },
    documents: documents.map((doc) => ({
      id: doc.id,
      title: doc.title,
      type: doc.type,
      status: doc.status,
      confidence: doc.confidence,
      expiresAt: doc.expiresAt,
      lifecycleState: doc.lifecycleState,
      missing: parseMissing(doc.extraction),
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    })),
    activity: auditLogs.map((event) => ({
      action: event.action,
      target: String((event.metadata as Record<string, unknown> | null)?.target ?? event.entity ?? ""),
      time: event.createdAt.toISOString(),
    })),
  });

  const supplierDetail = {
    id: supplier.id,
    name: supplier.name,
    country: supplier.country,
    commodity: supplier.commodity,
    status: supplier.status,
    risk: supplier.risk,
    region: supplier.region,
    notes: supplier.notes,
    plots: plots.length,
    evidence: supplier.evidencePct,
    lastUpdate: supplier.updatedAt.toISOString(),
    createdAt: supplier.createdAt.toISOString(),
    updatedAt: supplier.updatedAt.toISOString(),
  };

  const plotRecords = plots.map((plot) => ({
    id: plot.id,
    supplierId: plot.supplierId,
    supplier: supplier.name,
    crop: plot.crop,
    latitude: plot.latitude,
    longitude: plot.longitude,
    hectares: plot.hectares,
    deforestationRisk: plot.deforestationRisk,
    evidence: plot.evidenceStatus,
    createdAt: plot.createdAt.toISOString(),
    updatedAt: plot.updatedAt.toISOString(),
  }));

  const documentRecords = documents.map((doc) => ({
    id: doc.id,
    title: doc.title,
    type: doc.type,
    supplier: supplier.name,
    status: doc.status,
    confidence: doc.confidence,
    missing: [],
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }));

  const portalRecords = portalRequests.map((req) => ({
    id: req.id,
    supplierName: supplier.name,
    supplierEmail: req.supplierEmail,
    status: req.status,
    expiresAt: req.expiresAt.toISOString(),
    respondedAt: req.respondedAt?.toISOString() ?? null,
    createdAt: req.createdAt.toISOString(),
  }));

  const activityRecords = auditLogs.map((event) => {
    const meta =
      typeof event.metadata === "object" && event.metadata !== null && !Array.isArray(event.metadata)
        ? (event.metadata as Record<string, unknown>)
        : {};
    const rawTarget = String(meta.target ?? event.entity ?? "");
    return {
      actor: event.user?.name ?? event.user?.email ?? "System",
      action: event.action,
      object: event.entity,
      target: rawTarget,
      time: event.createdAt.toISOString(),
      ip: String(meta.ip ?? "server"),
    };
  });

  return (
    <AppShell active="/suppliers">
      <PageHeader
        eyebrow={supplier.commodity}
        title={supplier.name}
        copy={`${supplier.country}${supplier.region ? ` · ${supplier.region}` : ""} · ${supplier.evidencePct}% evidence complete`}
      />
      <SupplierIntelligencePanel intel={supplierIntelligence} />
      <SupplierWorkspace
        supplier={supplierDetail}
        plots={plotRecords}
        documents={documentRecords}
        portalRequests={portalRecords}
        activity={activityRecords}
      />
    </AppShell>
  );
}
