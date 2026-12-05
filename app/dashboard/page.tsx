import type { Metadata } from "next";
import { ArrowUpRight, FileCheck2, Globe2, Radar, ShieldCheck } from "lucide-react";
import { AppShell, MetricCard, PageHeader } from "@/components/saas/AppShell";
import { EnvironmentalIntelligencePanel, EvidenceFunnel, RiskHeatmap } from "@/components/saas/CinematicDataViz";
import {
  EnterpriseCommandCenter,
  OperationalIntelligencePanel,
  RevenueIntelligencePanel,
  RiskIntelligencePanel,
} from "@/components/saas/EnterpriseIntelligence";
import { LiveTradeFeed } from "@/components/saas/LiveTradeFeed";
import { ComplianceForecast } from "@/components/saas/ComplianceForecast";
import { OnboardingChecklist } from "@/components/saas/OnboardingChecklist";
import { AIComplianceStory } from "@/components/saas/AIComplianceStory";
import { AchievementCelebration } from "@/components/saas/AchievementCelebration";
import { getLiveFeedSnapshot } from "@/lib/live-feed";
import { humanizeAction, humanizeDocType } from "@/lib/labels";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { analyseWorkspaceRisk, assessWorkspaceDdsReadiness, getEudrDeadlineStatus } from "@/lib/ai-risk";
import { generateNextBestActions } from "@/lib/workflow-assistant";
import { NextBestActions } from "@/components/saas/NextBestActions";

export const metadata: Metadata = {
  title: "Workspace Dashboard",
  description:
    "Terravyr workspace dashboard for supplier readiness, plot risk, AI queues, evidence status, and audit-pack progress.",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  const user = await requireUser();
  const [data, liveFeed] = await Promise.all([
    getWorkspaceData(user.workspaceId),
    getLiveFeedSnapshot(user.workspaceId),
  ]);
  const reviewDocuments = data.documents.filter((document) => document.status === "Needs review").length;
  const riskPlots = data.plots.filter((plot) => !["Low", "Unassessed"].includes(plot.deforestationRisk)).length;
  const usageBars = [
    { label: "AI", value: data.usage.aiCreditsUsed, limit: data.usage.aiCreditsLimit },
    { label: "API", value: data.usage.apiCalls, limit: data.usage.apiLimit },
    { label: "GB", value: data.usage.storageUsedGb, limit: data.usage.storageLimitGb },
  ];
  const activeCorridors = new Map<string, { origin: string; plots: number; readiness: number; suppliers: number }>();

  for (const supplier of data.suppliers) {
    const key = `${supplier.commodity}-${supplier.country}`;
    const current = activeCorridors.get(key) ?? {
      origin: supplier.country,
      plots: 0,
      readiness: 0,
      suppliers: 0,
    };
    activeCorridors.set(key, {
      origin: current.origin,
      plots: current.plots + supplier.plots,
      readiness: current.readiness + supplier.evidence,
      suppliers: current.suppliers + 1,
    });
  }

  const intelligenceTasks = [
    { icon: FileCheck2, text: `${reviewDocuments} evidence records ready for review` },
    { icon: Radar, text: `${riskPlots} plot boundaries need risk validation` },
    { icon: Globe2, text: `${activeCorridors.size} live commodity corridors in workspace` },
    { icon: ShieldCheck, text: `${data.reports.length} audit packs generated from persistent data` },
  ];

  // Workflow Assistant — real, prioritized next best actions + compliance forecast.
  const riskAssessment = analyseWorkspaceRisk(data);
  const ddsReadiness = assessWorkspaceDdsReadiness(
    data.suppliers.map((s) => ({
      id: s.id, name: s.name, country: s.country, commodity: s.commodity,
      evidence: s.evidence, plots: s.plots, risk: s.risk, status: s.status,
    })),
  );
  const highRiskSupplierCount = data.suppliers.filter((s) => s.risk === "High" || s.risk === "Critical").length;
  const deforestationAlertCount = data.plots.filter((p) => p.gfwAlertActive).length;

  // Personalized greeting (11.3 delight feature)
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = user.name?.split(" ")[0] ?? user.email?.split("@")[0] ?? "there";

  // Evidence expiry radar (5.2)
  const expiringDocs30d = data.documents.filter(
    (d) => d.expiresAt != null &&
      new Date(d.expiresAt) > new Date() &&
      new Date(d.expiresAt) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  ).length;
  const expiredDocsCount = data.documents.filter(
    (d) => d.expiresAt != null && new Date(d.expiresAt) < new Date()
  ).length;

  const nextBestActions = generateNextBestActions({
    data,
    highRiskSupplierCount,
    ddsReadyWithoutRecord: ddsReadiness.ready.length,
    expiringEvidence: expiringDocs30d,
    expiredEvidence: expiredDocsCount,
    alerts: deforestationAlertCount > 0
      ? [{ type: "gfw_deforestation", severity: "critical", title: "Deforestation alert" }]
      : [],
  });
  const deadlineStatus = getEudrDeadlineStatus();
  const daysToEudr = deadlineStatus.daysToMain;
  const readiness = data.metrics.workspaceReadiness ?? data.metrics.evidenceAverage ?? 0;
  const healthGrade =
    readiness >= 90 ? "A" : readiness >= 75 ? "B" : readiness >= 60 ? "C" : readiness >= 40 ? "D" : "F";
  const healthGradeColor =
    healthGrade === "A" || healthGrade === "B"
      ? "text-green-700"
      : healthGrade === "C"
        ? "text-yellow-700"
        : "text-red-700";
  const eudrUrgency =
    daysToEudr <= 30 ? "red" :
    daysToEudr <= 90 ? "amber" :
    "green";

  return (
    <AppShell active="/dashboard" signalModel={data.workspaceSignalModel}>
      {/* Personalized greeting */}
      <div className="mb-2">
        <p className="text-sm font-medium text-zinc-500">{greeting}, <span className="text-zinc-800 font-semibold">{firstName}</span>.</p>
      </div>

      <PageHeader
        eyebrow="Dashboard"
        title="Your supplier evidence workspace."
        copy="Track supplier readiness, plot risk, AI extraction queues, and audit-pack progress across your full supply chain."
        action={
          <a
            href="/evidence"
            className="w-fit rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1"
          >
            Upload Evidence
          </a>
        }
      />

      <div className="space-y-6">
      <div className={`flex items-center justify-between rounded-sm px-6 py-4 ${
        eudrUrgency === "red"
          ? "bg-red-950 text-white"
          : eudrUrgency === "amber"
            ? "bg-amber-950 text-white"
            : "bg-green-950 text-white"
      }`}>
        <div className="flex items-center gap-6">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">EUDR Enforcement Deadline</p>
            <p className="mt-0.5 text-sm font-semibold">30 December 2026 — EU Deforestation Regulation</p>
          </div>
          <div className="hidden border-l border-white/20 pl-6 sm:block">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">Days remaining</p>
            <p className="mt-0.5 text-3xl font-medium tracking-tighter">{daysToEudr.toLocaleString("en")}</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden border-l border-white/20 pl-6 sm:block">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">Workspace health</p>
            <p className={`mt-0.5 text-4xl font-black tracking-tighter ${healthGradeColor}`}>{healthGrade}</p>
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <a
              href="/dds"
              className="shrink-0 rounded-full bg-white/15 border border-white/30 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-white/25"
            >
              Submit DDS →
            </a>
            <a
              href="/reports"
              className="shrink-0 rounded-full border border-white/20 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white/70 transition-all hover:bg-white/10"
            >
              Audit pack
            </a>
          </div>
        </div>
      </div>

      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Evidence readiness"
          value={`${data.metrics.evidenceAverage}%`}
          detail="Average completion across live supplier evidence records."
          tone="dark"
          href="/evidence"
        />
        <MetricCard
          label="Mapped hectares"
          value={data.metrics.mappedHectares.toLocaleString("en")}
          detail="Sourcing land under active geolocation review."
          href="/plots"
        />
        <MetricCard
          label="Supplier records"
          value={data.metrics.supplierCount.toLocaleString("en")}
          detail="Active suppliers tracked across your supply chain."
          href="/suppliers"
        />
        <MetricCard
          label="Audit packs"
          value={data.metrics.auditPackCount.toLocaleString("en")}
          detail="Generated reports with export history and audit trail."
          href="/reports"
        />
      </div>

      {/* Evidence expiry radar */}
      {(expiringDocs30d > 0 || expiredDocsCount > 0) && (
        <div className="flex flex-wrap gap-3">
          {expiredDocsCount > 0 && (
            <a href="/evidence?filter=expired" className="flex items-center gap-2 rounded-full bg-red-50 border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors">
              <span className="size-2 rounded-full bg-red-500 animate-pulse" />
              {expiredDocsCount} expired {expiredDocsCount === 1 ? "document" : "documents"} — review required
            </a>
          )}
          {expiringDocs30d > 0 && (
            <a href="/evidence?filter=expiring" className="flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-4 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-colors">
              <span className="size-2 rounded-full bg-amber-500" />
              {expiringDocs30d} {expiringDocs30d === 1 ? "document" : "documents"} expiring within 30 days
            </a>
          )}
        </div>
      )}

      {/* Onboarding checklist (11.4) — shown when workspace is new, auto-dismissed */}
      <OnboardingChecklist
        supplierCount={data.metrics.supplierCount}
        plotCount={data.metrics.plotCount}
        documentCount={data.documents.length}
        memberCount={1}
        reportCount={data.reports.length}
      />

      {/* Next best actions — Workflow Assistant (real, prioritized, impact-quantified) */}
      <NextBestActions actions={nextBestActions} />

      {/* Compliance forecast widget (9.6 / DELIGHT 1.3) */}
      <ComplianceForecast
        currentReadiness={readiness}
        weeklyImprovementRate={riskAssessment.failurePrediction.weeklyImprovementRate}
        daysRemaining={daysToEudr}
      />

      {/* AI Compliance Story (9.8 / DELIGHT 1.4) — weekly narrative card */}
      <AIComplianceStory />

      {/* Achievement celebration (11.5) — confetti when workspace readiness ≥ 90% */}
      {readiness >= 90 && (
        <AchievementCelebration
          workspaceReadiness={readiness}
          milestoneKey={`workspace:${Math.floor(readiness / 10) * 10}`}
        />
      )}

      </div>

      <div className="mt-6">
        <EnvironmentalIntelligencePanel
          suppliers={data.suppliers}
          plots={data.plots}
          documents={data.documents}
          reports={data.reports}
          activity={data.activity}
          aiJobs={data.aiJobs}
          signalModel={data.workspaceSignalModel}
        />
      </div>

      <div className="mt-6">
        <EnterpriseCommandCenter analytics={data.analytics} />
      </div>

      <div className="mt-6">
        <RiskIntelligencePanel analytics={data.analytics} />
      </div>

      <div className="mt-6">
        <OperationalIntelligencePanel analytics={data.analytics} activity={data.activity} />
      </div>

      <div className="mt-6">
        <RevenueIntelligencePanel analytics={data.analytics} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <div className="grid gap-6 xl:col-span-7">
          <EvidenceFunnel
            suppliers={data.suppliers}
            plots={data.plots}
            documents={data.documents}
            reports={data.reports}
          />
          <LiveTradeFeed initial={liveFeed} variant="compact" />
        </div>
        <div className="grid gap-6 xl:col-span-5">
          <RiskHeatmap
            suppliers={data.suppliers}
            plots={data.plots}
            documents={data.documents}
            reports={data.reports}
            density="compact"
          />
          <section className="rounded-sm border border-green-900 bg-green-950 p-6 text-white">
            <p className="text-sm text-green-200/70">Intelligence queue</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">
              AI reviewer tasks
            </h2>
            <div className="mt-6 grid gap-3">
              {intelligenceTasks.map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-start gap-3 rounded-sm border border-green-900/60 bg-green-900/30 p-3">
                  <Icon className="mt-0.5 size-4 shrink-0 text-emerald-300" />
                  <span className="text-sm font-medium leading-relaxed text-green-50/80">{text}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <section className="rounded-sm bg-white p-6 xl:col-span-12">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-zinc-400">Supplier graph</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight">
                Active readiness lanes
              </h2>
            </div>
            <a href="/suppliers" className="center-item size-11 rounded-full border border-zinc-200">
              <ArrowUpRight className="size-4" />
              <span className="sr-only">Open suppliers</span>
            </a>
          </div>

          <div className="mt-6 grid gap-4">
            {data.suppliers.slice(0, 6).map((supplier) => (
              <div key={supplier.id} className="grid gap-4 border-t border-zinc-100 pt-4 md:grid-cols-12">
                <div className="md:col-span-4">
                  <h3 className="text-base font-semibold tracking-tight text-zinc-900">
                    {supplier.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400">{supplier.country} · {supplier.commodity}</p>
                </div>
                <div className="text-sm font-medium text-zinc-500 md:col-span-2">
                  {supplier.risk} risk
                </div>
                <div className="md:col-span-6">
                  <div className="relative h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 h-full rounded-full bg-green-700 transition-all duration-1000 ease-out"
                      style={{ width: `${supplier.evidence}%` }}
                    >
                      <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/30 to-transparent animate-pulse" />
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-zinc-400">
                    {supplier.evidence}% evidence complete
                  </p>
                </div>
              </div>
            ))}
            {!data.suppliers.length && (
              <p className="border-t border-zinc-100 pt-4 text-sm font-medium text-zinc-500">
                Add suppliers to start the readiness graph.
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <section className="rounded-sm bg-white p-6 xl:col-span-8">
          <p className="text-sm text-zinc-400">Commodity corridors</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            Live sourcing coverage
          </h2>
          <div className="mt-6 grid gap-3">
            {[...activeCorridors.entries()].map(([key, corridor]) => (
              <div
                key={key}
                className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12"
              >
                <span className="md:col-span-2">{key.split("-")[0]}</span>
                <span className="text-zinc-500 md:col-span-3">{corridor.origin}</span>
                <span className="text-zinc-500 md:col-span-2">Workspace</span>
                <span className="md:col-span-2">{corridor.plots.toLocaleString("en")} plots</span>
                <span className="text-green-800 md:col-span-1">
                  {Math.round(corridor.readiness / Math.max(corridor.suppliers, 1))}%
                </span>
                <span className="text-right text-zinc-400 md:col-span-2">
                  {corridor.suppliers} suppliers
                </span>
              </div>
            ))}
            {!activeCorridors.size && (
              <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
                Corridors appear after suppliers are created.
              </p>
            )}
          </div>
        </section>
        <section className="rounded-sm bg-white p-6 xl:col-span-4">
          <p className="text-sm text-zinc-400">Usage trend</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            AI credits
          </h2>
          <div className="mt-10 flex h-44 items-end gap-3">
            {usageBars.map((item) => {
              const height = item.value <= 0 ? 0 : Math.max(8, Math.min(160, (item.value / Math.max(item.limit, 1)) * 160));
              return (
              <div key={item.label} className="flex flex-1 flex-col items-center gap-2">
                <div
                  className="w-full rounded-t-sm bg-green-800"
                  style={{ height: `${height}px` }}
                />
                <span className="text-[10px] text-zinc-300">{item.label}</span>
              </div>
              );
            })}
          </div>
          <p className="mt-5 text-sm font-medium text-zinc-500">
            Usage is metered from live workspace events for billing and rate-limit enforcement.
          </p>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <section className="rounded-sm bg-white p-6 xl:col-span-5">
          <p className="text-sm text-zinc-400">Evidence vault</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            Recent documents
          </h2>
          <div className="mt-6 grid gap-4">
            {data.documents.slice(0, 6).map((document) => (
              <div key={document.id} className="border-t border-zinc-100 pt-4">
                <p className="text-xs font-black uppercase tracking-wider text-zinc-300">
                  {humanizeDocType(document.type)}
                </p>
                <p className="mt-2 text-sm font-medium text-zinc-900">{document.title}</p>
              </div>
            ))}
            {!data.documents.length && (
              <p className="border-t border-zinc-100 pt-4 text-sm font-medium text-zinc-500">
                Evidence documents appear after upload or extraction.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 xl:col-span-7">
          <p className="text-sm text-zinc-400">Audit log</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            Workspace activity
          </h2>
          <div className="mt-6 grid gap-3">
            {data.activity.slice(0, 8).map((event, index) => (
              <div key={`${event.action}-${index}`} className="flex justify-between border-t border-zinc-100 pt-4 text-sm font-medium">
                <span>{humanizeAction(event.action)}</span>
                <span className="text-zinc-300">{new Date(event.time).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })}</span>
              </div>
            ))}
            {!data.activity.length && (
              <p className="border-t border-zinc-100 pt-4 text-sm font-medium text-zinc-500">
                System actions will be recorded here as they happen.
              </p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
