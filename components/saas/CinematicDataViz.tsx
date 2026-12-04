import type { CSSProperties } from "react";
import type {
  ActivityRecord,
  AiJobRecord,
  EvidenceRecord,
  PlotRecord,
  ReportRecord,
  SupplierRecord,
  UsageSnapshot,
  WorkspaceSignalModel,
} from "@/lib/workspace-data";
import { humanizeAction, humanizeReportStatus } from "@/lib/labels";
import { OperationalIntelligenceSpace } from "@/components/saas/OperationalIntelligenceSpaceLazy";
import { cn } from "@/lib/utils";

function pct(value: number, max: number) {
  if (!max || value <= 0) return 0;
  return Math.max(8, Math.min(100, Math.round((value / max) * 100)));
}

// ACTION_LABELS and formatActivityAction removed — using shared humanizeAction from lib/report-pdf

export function EnvironmentalIntelligencePanel({
  suppliers,
  plots,
  documents = [],
  reports = [],
  activity = [],
  aiJobs = [],
  signalModel,
}: {
  suppliers: SupplierRecord[];
  plots: PlotRecord[];
  documents?: EvidenceRecord[];
  reports?: ReportRecord[];
  activity?: ActivityRecord[];
  aiJobs?: AiJobRecord[];
  signalModel?: WorkspaceSignalModel;
}) {
  const mappedHectares = Math.round(plots.reduce((sum, plot) => sum + plot.hectares, 0));
  const countries = new Set(suppliers.map((supplier) => supplier.country)).size;
  const reviewCount = activity.filter((event) =>
    /review|validat|approve|reject|decision/i.test(`${event.action} ${event.target}`),
  ).length;
  const readiness = signalModel?.readiness ?? 0;
  const riskPressure = signalModel?.riskPressure ?? 0;
  const activityVelocity = signalModel?.activityVelocity ?? 0;
  const aiThroughput = signalModel?.aiThroughput ?? 0;

  return (
    <section className="grid gap-8 rounded-sm border border-zinc-800 bg-black p-6 text-white xl:grid-cols-12" data-liquid-chrome="false">
      <div className="xl:col-span-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
              Operational intelligence space
            </p>
            <h2 className="mt-2 text-3xl font-medium leading-tight tracking-tighter text-white">
              A living field of suppliers, proofs, audits, and AI work.
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] font-black uppercase tracking-[0.18em]">
            <span className="rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1 text-zinc-300">
              {readiness}% ready
            </span>
            <span
              className={cn(
                "rounded-full border px-3 py-1",
                riskPressure > 30
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300",
              )}
            >
              {riskPressure > 30 ? "Risk elevated" : "Risk normal"}
            </span>
            <span className="rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1 text-zinc-300">
              {activityVelocity} ops/d
            </span>
            <span className="rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1 text-zinc-300">
              {aiThroughput} AI jobs/h
            </span>
          </div>
        </div>
        <div className="mt-5">
          <OperationalIntelligenceSpace
            suppliers={suppliers}
            plots={plots}
            documents={documents}
            reports={reports}
            activity={activity}
            aiJobs={aiJobs}
            signalModel={signalModel}
          />
        </div>
        <p className="mt-3 text-xs font-medium text-zinc-500">
          A live operating field: every node is a real workspace record flowing through the
          compliance pipeline, with intelligence signals and AI agents running across the canvas.
          Hover any node to inspect supplier, plot, evidence, audit, review, or AI state.
        </p>
      </div>
      <div className="flex flex-col justify-between xl:col-span-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
            Field intelligence
          </p>
          <h3 className="mt-2 text-2xl font-medium leading-tight tracking-tighter text-white">
            The workspace resolves into one operational layer.
          </h3>
          <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-400">
            Procurement, sustainability, and compliance teams read the same connected field:
            supplier identity, plot exposure, document confidence, reviewer decisions,
            exports, and AI work.
          </p>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[
            ["Origins", countries.toLocaleString("en")],
            ["Hectares", mappedHectares.toLocaleString("en")],
            ["Reviews", reviewCount.toLocaleString("en")],
          ].map(([label, value]) => (
            <div key={label} className="rounded-sm border border-zinc-800 bg-zinc-950 p-4">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
                {label}
              </p>
              <p className="mt-3 space-font text-3xl tracking-tighter text-white">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em]">
          <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-1 text-zinc-400">
            {suppliers.length} suppliers
          </span>
          <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-1 text-zinc-400">
            {plots.length} plots
          </span>
          <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-1 text-zinc-400">
            {documents.length} evidence
          </span>
          <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-1 text-zinc-400">
            {reports.length} audits
          </span>
        </div>
      </div>
    </section>
  );
}

export function EvidenceFunnel({
  suppliers,
  plots,
  documents,
  reports,
}: {
  suppliers: SupplierRecord[];
  plots: PlotRecord[];
  documents: EvidenceRecord[];
  reports: ReportRecord[];
}) {
  const stages = [
    ["Supplier identity", suppliers.length, "Active supplier records"],
    ["Geolocation", plots.length, "Plots with risk context"],
    ["Evidence vault", documents.length, "Documents under review"],
    ["Audit packs", reports.length, "Exports ready for buyers"],
  ] as const;
  const max = Math.max(...stages.map(([, value]) => value), 1);

  return (
    <section className="rounded-sm bg-white p-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="text-sm text-zinc-400">Evidence conversion</p>
          <h2 className="mt-4 text-5xl font-medium leading-none tracking-tighter">
            From raw supplier data to defensible proof.
          </h2>
          <p className="mt-6 text-sm font-medium leading-relaxed text-zinc-500">
            See where your compliance work needs attention — import suppliers, validate plots,
            request documents, or generate your next audit pack.
          </p>
        </div>
        <div className="grid gap-4 lg:col-span-8">
          {stages.map(([label, value, detail], index) => (
            <div key={label} className="cinematic-meter-row">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-400">
                  0{index + 1} · {label}
                </p>
                <p className="mt-2 text-sm font-medium text-zinc-500">{detail}</p>
              </div>
              <div className="min-w-0">
                <div className="relative h-3 overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="absolute inset-y-0 left-0 h-full rounded-full bg-zinc-950 transition-all duration-1000 ease-out"
                    style={{ width: `${pct(value, max)}%` }}
                  />
                </div>
              </div>
              <p className="space-font text-right text-4xl tracking-tighter text-zinc-950">{value.toLocaleString("en")}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function plotReadinessScore(risk: string, evidenceStatus: string) {
  const normalizedRisk = risk.toLowerCase();
  const riskScore = normalizedRisk.includes("low")
    ? 100
    : normalizedRisk.includes("medium")
      ? 68
      : normalizedRisk.includes("high")
        ? 32
        : 45;
  const evidenceBonus = /valid|review|mapped|boundary/i.test(evidenceStatus) ? 12 : 0;
  return Math.max(0, Math.min(100, riskScore + evidenceBonus));
}

export function RiskHeatmap({
  suppliers,
  plots,
  documents = [],
  reports = [],
  density = "wide",
}: {
  suppliers: SupplierRecord[];
  plots: PlotRecord[];
  documents?: EvidenceRecord[];
  reports?: ReportRecord[];
  density?: "wide" | "compact";
}) {
  const rows = suppliers.slice(0, 6);
  const cells = [
    { key: "identity", label: "Identity" },
    { key: "plot", label: "Plot" },
    { key: "legality", label: "Legality" },
    { key: "transport", label: "Transport" },
    { key: "buyer", label: "Buyer" },
    { key: "export", label: "Export" },
  ] as const;

  return (
    <section className="rounded-sm bg-white p-6">
      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-zinc-400">Risk heatmap</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">Evidence pressure by supplier lane</h2>
        </div>
        <p className="max-w-md text-sm font-medium leading-relaxed text-zinc-500">
          Heat is calculated from supplier readiness, plot count, and current risk flags so
          reviewers can prioritize the lanes most likely to delay buyer approval.
        </p>
      </div>
      <div className="grid gap-3">
        {rows.length ? (
          rows.map((supplier) => {
            const supplierPlots = plots.filter((plot) => plot.supplierId === supplier.id);
            const supplierDocuments = documents.filter((document) => document.supplier === supplier.name);
            return (
            <div key={supplier.id} className="grid gap-3 md:grid-cols-[180px_1fr] md:items-center">
              <div>
                <p className="truncate text-sm font-bold text-zinc-950">{supplier.name}</p>
                <p className="text-xs font-medium text-zinc-400">
                  {supplier.risk} risk · {supplier.plots || supplierPlots.length} plots · {supplierDocuments.length} evidence
                </p>
              </div>
              <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3", density === "wide" && "xl:grid-cols-6")}>
                {cells.map((cell) => {
                  const state = evidenceLaneState({
                    lane: cell.key,
                    supplier,
                    supplierPlots,
                    supplierDocuments,
                    reports,
                  });
                  return (
                    <details key={`${supplier.id}-${cell.key}`} className="cinematic-heat-lane group">
                      <summary
                        className="cinematic-heat-cell"
                        data-state={state.tone}
                        style={
                          {
                            "--heat-alpha": `${Math.max(0.14, state.pressure / 120)}`,
                            "--heat-completion": `${state.completion / 100}`,
                          } as CSSProperties
                        }
                        aria-label={`${supplier.name} ${cell.label}: ${state.status}, ${state.completion}% complete`}
                      >
                        <span className="text-[10px] font-black uppercase tracking-[0.14em] opacity-60">
                          {state.status}
                        </span>
                        <span className="space-font text-xl tracking-tighter">{state.completion}%</span>
                      </summary>
                      <div className="cinematic-heat-detail">
                        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-green-900">
                          {state.primary}
                        </p>
                        <p className="mt-1 text-xs font-medium leading-relaxed text-zinc-500">
                          {state.detail}
                        </p>
                      </div>
                      <p className="mt-2 hidden text-[10px] font-bold uppercase tracking-wider text-zinc-300 md:block">
                        {cell.label}
                      </p>
                    </details>
                  );
                })}
              </div>
            </div>
            );
          })
        ) : (
          <p className="rounded-sm bg-zinc-50 p-4 text-sm font-medium text-zinc-500">
            Add suppliers, plots, and evidence to activate lane-level risk pressure.
          </p>
        )}
      </div>
    </section>
  );
}

type EvidenceLane = "identity" | "plot" | "legality" | "transport" | "buyer" | "export";

type EvidenceLaneState = {
  completion: number;
  pressure: number;
  status: "Ready" | "Review" | "Missing";
  tone: "ready" | "review" | "missing";
  primary: string;
  detail: string;
};

function riskPenalty(risk: string) {
  const normalized = risk.toLowerCase();
  if (normalized.includes("high")) return 26;
  if (normalized.includes("medium")) return 16;
  if (normalized.includes("unassessed")) return 12;
  return 0;
}

function documentCompletion(documents: EvidenceRecord[]) {
  if (!documents.length) return 0;
  const confidence = Math.round(
    documents.reduce((sum, document) => sum + document.confidence, 0) / documents.length,
  );
  return Math.max(0, Math.min(100, confidence));
}

function matchingDocuments(documents: EvidenceRecord[], keywords: string[]) {
  return documents.filter((document) => {
    const haystack = `${document.title} ${document.type} ${document.status}`.toLowerCase();
    return keywords.some((keyword) => haystack.includes(keyword));
  });
}

function resolveLaneTone(completion: number, penalty: number) {
  if (completion < 35) return { status: "Missing", tone: "missing" } as const;
  if (completion < 76 || penalty >= 16) return { status: "Review", tone: "review" } as const;
  return { status: "Ready", tone: "ready" } as const;
}

function evidenceLaneState({
  lane,
  supplier,
  supplierPlots,
  supplierDocuments,
  reports,
}: {
  lane: EvidenceLane;
  supplier: SupplierRecord;
  supplierPlots: PlotRecord[];
  supplierDocuments: EvidenceRecord[];
  reports: ReportRecord[];
}): EvidenceLaneState {
  const penalty = riskPenalty(supplier.risk);
  const legalityDocuments = matchingDocuments(supplierDocuments, [
    "legal",
    "license",
    "certificate",
    "permit",
    "origin",
    "eudr",
    "due diligence",
  ]);
  const transportDocuments = matchingDocuments(supplierDocuments, [
    "transport",
    "shipment",
    "invoice",
    "delivery",
    "bill",
    "packing",
    "export",
  ]);

  let completion = 0;
  let primary = "";
  let detail = "";

  if (lane === "identity") {
    completion = supplier.evidence;
    primary = supplier.status;
    detail = `${supplier.country} · ${supplier.commodity} · updated ${supplier.lastUpdate}`;
  }

  if (lane === "plot") {
    completion = supplierPlots.length
      ? Math.round(supplierPlots.reduce((sum, plot) => sum + plotReadinessScore(plot.deforestationRisk, plot.evidence), 0) / supplierPlots.length)
      : 0;
    primary = supplierPlots.length ? `${supplierPlots.length} mapped plot${supplierPlots.length === 1 ? "" : "s"}` : "No plots";
    detail = supplierPlots.length
      ? `${supplierPlots.reduce((sum, plot) => sum + plot.hectares, 0).toFixed(1)} ha under ${supplier.risk.toLowerCase()} risk review`
      : "Create at least one geolocated plot before buyer review.";
  }

  if (lane === "legality") {
    const evidence = legalityDocuments.length ? legalityDocuments : supplierDocuments;
    completion = documentCompletion(evidence);
    primary = evidence.length ? `${evidence.length} legal evidence item${evidence.length === 1 ? "" : "s"}` : "Legal proof missing";
    detail = evidence.length
      ? `${Math.round(evidence.reduce((sum, document) => sum + document.confidence, 0) / evidence.length)}% average extraction confidence`
      : "Upload certificates, origin declarations, or due diligence records.";
  }

  if (lane === "transport") {
    completion = documentCompletion(transportDocuments);
    primary = transportDocuments.length ? `${transportDocuments.length} logistics record${transportDocuments.length === 1 ? "" : "s"}` : "Transport proof pending";
    detail = transportDocuments.length
      ? "Shipment, invoice, or export evidence is available for review."
      : "Attach shipment, invoice, or delivery documents before export.";
  }

  if (lane === "buyer") {
    completion = reports.length
      ? Math.round((reports.filter((report) => report.exportCount > 0).length / reports.length) * 100)
      : 0;
    primary = reports.length ? `${reports.length} buyer pack${reports.length === 1 ? "" : "s"}` : "Buyer pack not generated";
    detail = reports.length
      ? "Workspace reports are available for controlled buyer sharing."
      : "Generate an audit pack after supplier and evidence readiness improve.";
  }

  if (lane === "export") {
    completion = reports.length
      ? Math.round((reports.reduce((sum, report) => sum + report.exportCount, 0) / reports.length) * 100)
      : 0;
    primary = reports.length ? "Export trail exists" : "Export not ready";
    detail = reports.length
      ? "Audit pack exports are recorded against this workspace."
      : "Complete the evidence lane before controlled export.";
  }

  const normalizedCompletion = Math.max(0, Math.min(100, completion));
  const resolved = resolveLaneTone(normalizedCompletion, penalty);

  return {
    completion: normalizedCompletion,
    pressure: Math.max(12, Math.min(100, 100 - normalizedCompletion + penalty)),
    status: resolved.status,
    tone: resolved.tone,
    primary,
    detail,
  };
}

export function AIOperationsRibbon({
  jobs,
  usage,
}: {
  jobs: AiJobRecord[];
  usage: UsageSnapshot;
}) {
  const creditsPct = Math.round((usage.aiCreditsUsed / Math.max(usage.aiCreditsLimit, 1)) * 100);
  const completed = jobs.filter((job) => job.status === "completed").length;
  const lanes = [
    ["Queued jobs", jobs.length],
    ["Completed", completed],
    ["AI credits", creditsPct],
    ["API calls", usage.apiCalls],
  ] as const;
  const max = Math.max(...lanes.map(([, value]) => value), 1);

  return (
    <section className="rounded-sm border border-zinc-200 bg-zinc-950 p-6 text-white">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="text-sm text-zinc-500">AI operations flow</p>
          <h2 className="mt-4 text-5xl font-medium leading-none tracking-tighter text-white">
            Fast intelligence with visible controls.
          </h2>
          <p className="mt-6 text-sm font-medium leading-relaxed text-zinc-400">
            Monitor AI job volume, credit usage, and completion rates to keep extraction costs visible and under control.
          </p>
        </div>
        <div className="grid gap-4 lg:col-span-8">
          {lanes.map(([label, value], index) => (
            <div key={label} className="grid grid-cols-[120px_1fr_64px] items-center gap-4 text-sm font-medium">
              <span className="text-zinc-500">{label}</span>
              <div className="relative h-12 overflow-hidden rounded-sm border border-zinc-800 bg-zinc-900">
                <div
                  className="absolute inset-y-0 left-0 h-full bg-zinc-100 transition-all duration-1000 ease-out"
                  style={{ width: `${pct(value, max)}%`, animationDelay: `${index * 120}ms` }}
                />
              </div>
              <span className="space-font text-right text-3xl tracking-tighter text-white">
                {value.toLocaleString("en")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function EnterpriseTimeline({
  activity,
  reports,
}: {
  activity: ActivityRecord[];
  reports: ReportRecord[];
}) {
  const events = [
    ...activity.slice(0, 4).map((event) => ({
      label: humanizeAction(event.action),
      detail: event.target || event.object,
      time: event.time.slice(0, 10),
    })),
    ...reports.slice(0, 2).map((report) => ({
      label: report.title,
      detail: humanizeReportStatus(report.status),
      time: report.generatedAt,
    })),
  ].slice(0, 6);

  return (
    <section className="rounded-sm bg-white p-6">
      <p className="text-sm text-zinc-400">Enterprise operating rhythm</p>
      <div className="mt-8 grid gap-3">
        {events.length ? (
          events.map((event, index) => (
            <article key={`${event.label}-${index}`} className="cinematic-timeline-row">
              <span className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">{String(index + 1).padStart(2, "0")}</span>
              <div className="min-w-0">
                <h3 className="wrap-break-word text-xl font-medium leading-tight tracking-tighter">{event.label}</h3>
                <p className="mt-1 text-xs font-medium leading-relaxed text-zinc-500">{event.detail}</p>
              </div>
              <p className="text-[10px] font-black uppercase tracking-wider text-green-800">
                {compactTimelineDate(event.time)}
              </p>
            </article>
          ))
        ) : (
          <p className="rounded-sm bg-zinc-50 p-4 text-sm font-medium text-zinc-500">
            Activity and audit pack events will appear after users upload evidence, run reviews, or export packs.
          </p>
        )}
      </div>
    </section>
  );
}

function compactTimelineDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toISOString().slice(0, 10);
}
