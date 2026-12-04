"use client";

import { useEffect, useState } from "react";
import { humanizeAction } from "@/lib/labels";
import type {
  ActivityRecord,
  FlowLink,
  FlowNode,
  FunnelStage,
  IntelligenceTimeframe,
  RadarMetric,
  TrendPoint,
  WorkspaceAnalytics,
} from "@/lib/workspace-data";
import { cn } from "@/lib/utils";

const timeframes: Array<{ key: IntelligenceTimeframe; label: string }> = [
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "12m", label: "12 months" },
];

const readinessSeries = [
  { key: "supplierReadiness", label: "Supplier", color: "#d8f59c" },
  { key: "plotReadiness", label: "Plot", color: "#84cc16" },
  { key: "evidenceReadiness", label: "Evidence", color: "#166534" },
  { key: "exportReadiness", label: "Export", color: "#0f3d24" },
] as const;

function meterWidth(value: number, max: number, min = 4) {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(min, Math.min(100, (value / max) * 100));
}

export function EnterpriseCommandCenter({ analytics }: { analytics: WorkspaceAnalytics }) {
  const [timeframe, setTimeframe] = useState<IntelligenceTimeframe>("30d");
  const data = analytics.readinessTrend[timeframe];

  return (
    <section className="grid gap-6 xl:grid-cols-12">
      <div className="rounded-sm bg-white p-6 xl:col-span-8">
        <ChartHeader
          eyebrow="Workspace readiness"
          title="Readiness trend"
          detail="Supplier, plot, evidence, and export readiness from real workspace records."
          action={<TimeframeTabs value={timeframe} onChange={setTimeframe} />}
        />
        <ReadinessLineChart data={data} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-4">
        <ChartHeader
          eyebrow="Evidence velocity"
          title="Completion movement"
          detail="Uploads, approvals, rejections, and pending review by period."
        />
        <VelocityBars data={analytics.evidenceVelocity[timeframe]} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-5">
        <ChartHeader
          eyebrow="Supplier onboarding funnel"
          title="From invite to export-ready"
          detail="Every stage is counted from suppliers, plots, evidence, and reports."
        />
        <SupplierFunnel stages={analytics.supplierFunnel} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-7">
        <ChartHeader
          eyebrow="Audit pack production engine"
          title="Generated, reviewed, exported"
          detail="Report and export events stitched into an operational production timeline."
        />
        <AuditTimeline data={analytics.auditTimeline[timeframe]} />
      </div>
    </section>
  );
}

export function RiskIntelligencePanel({ analytics }: { analytics: WorkspaceAnalytics }) {
  return (
    <section className="grid gap-6 xl:grid-cols-12">
      <div className="rounded-sm bg-white p-6 xl:col-span-5">
        <ChartHeader
          eyebrow="Compliance exposure radar"
          title="Readiness by control plane"
          detail="Legality, geolocation, evidence, transport, audit, and buyer exposure."
        />
        <RadarChart metrics={analytics.exposureRadar} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-7">
        <ChartHeader
          eyebrow="Risk change timeline"
          title="Where exposure is moving"
          detail="New and increasing risk signals from live plot, evidence, and activity records."
        />
        <RiskTimeline changes={analytics.riskChanges} />
      </div>
    </section>
  );
}

export function OperationalIntelligencePanel({
  analytics,
  activity,
}: {
  analytics: WorkspaceAnalytics;
  activity: ActivityRecord[];
}) {
  return (
    <section className="grid gap-6 xl:grid-cols-12">
      <div className="cinematic-visual-panel rounded-sm bg-green-950 p-6 text-white xl:col-span-7">
        <ChartHeader
          eyebrow="Commodity flow visualization"
          title="Supplier to export operating graph"
          detail="A live operational chain drawn from suppliers, plots, evidence, audit packs, buyer review, and exports."
          dark
        />
        <CommodityFlow nodes={analytics.flow.nodes} links={analytics.flow.links} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-5">
        <ChartHeader
          eyebrow="Workspace pulse"
          title="Operational tempo"
          detail="Activity volume, evidence velocity, AI utilization, and readiness movement."
        />
        <WorkspacePulse analytics={analytics} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-12">
        <ChartHeader
          eyebrow="Corridor activity stream"
          title="Recent movement"
          detail="Uploads, validations, reviews, exports, and approvals with timestamps."
        />
        <ActivityStream activity={activity} />
      </div>
    </section>
  );
}

export function AIIntelligencePanel({ analytics }: { analytics: WorkspaceAnalytics }) {
  return (
    <section className="grid gap-6 xl:grid-cols-12">
      <div className="rounded-sm bg-white p-6 xl:col-span-4">
        <ChartHeader
          eyebrow="AI extraction performance"
          title="Files, success, confidence"
          detail="Processed files, failures, processing time, and extraction confidence."
        />
        <AIKpis analytics={analytics} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-4">
        <ChartHeader
          eyebrow="AI review queue"
          title="Live job state"
          detail="Pending, processing, completed, and failed jobs from the AI job table."
        />
        <QueueBars items={analytics.aiPerformance.statusCounts} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-4">
        <ChartHeader
          eyebrow="AI confidence analytics"
          title="Confidence distribution"
          detail="Extraction confidence grouped by persisted AI job results."
        />
        <QueueBars items={analytics.aiPerformance.confidenceDistribution} />
      </div>
    </section>
  );
}

export function RevenueIntelligencePanel({ analytics }: { analytics: WorkspaceAnalytics }) {
  return (
    <section className="grid gap-6 xl:grid-cols-12">
      <div className="rounded-sm bg-white p-6 xl:col-span-4">
        <ChartHeader
          eyebrow="Revenue intelligence"
          title="Usage pressure"
          detail={`${analytics.revenue.planName === "Trial" ? "Free Trial" : analytics.revenue.planName} workspace, ${analytics.revenue.subscriptionStatus === "trialing" ? "free trial active" : analytics.revenue.subscriptionStatus === "active" ? "active" : analytics.revenue.subscriptionStatus} status.`}
        />
        <div className="mt-8">
          <RadialProgress value={analytics.revenue.usagePressure} label="Usage pressure" />
          <p className="mt-6 text-sm font-medium leading-relaxed text-zinc-500">
            {analytics.revenue.nextLimit}. Projected overage: {analytics.revenue.projectedOverage}%.
          </p>
        </div>
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-4">
        <ChartHeader
          eyebrow="Workspace growth"
          title="Operating volume"
          detail="Suppliers, plots, evidence, and reports accumulated from real records."
        />
        <GrowthMiniChart data={analytics.workspaceGrowth["30d"]} />
      </div>
      <div className="rounded-sm bg-white p-6 xl:col-span-4">
        <ChartHeader
          eyebrow="ROI dashboard"
          title="Operational return"
          detail="Estimated from actual evidence, AI, report, and export usage."
        />
        <RoiGrid analytics={analytics} />
      </div>
    </section>
  );
}

function ChartHeader({
  eyebrow,
  title,
  detail,
  action,
  dark = false,
}: {
  eyebrow: string;
  title: string;
  detail: string;
  action?: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <p className={cn("text-sm", dark ? "text-green-100/60" : "text-zinc-400")}>{eyebrow}</p>
        <h2 className="mt-3 text-4xl font-medium tracking-tighter">{title}</h2>
        <p className={cn("mt-3 max-w-xl text-sm font-medium leading-relaxed", dark ? "text-green-50/70" : "text-zinc-500")}>
          {detail}
        </p>
      </div>
      {action}
    </div>
  );
}

function TimeframeTabs({
  value,
  onChange,
}: {
  value: IntelligenceTimeframe;
  onChange: (value: IntelligenceTimeframe) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {timeframes.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onChange(item.key)}
          className={cn(
            "rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-wider transition-all",
            value === item.key ? "bg-green-900 text-white" : "bg-zinc-50 text-zinc-500",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function ReadinessLineChart({ data }: { data: TrendPoint[] }) {
  const [hoverIndex, setHoverIndex] = useState(data.length - 1);
  const width = 720;
  const height = 300;
  const padding = { top: 24, right: 18, bottom: 42, left: 34 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const xFor = (index: number) => padding.left + (index / Math.max(data.length - 1, 1)) * plotWidth;
  const yFor = (value: number) => padding.top + (1 - value / 100) * plotHeight;
  const hovered = data[Math.max(0, Math.min(hoverIndex, data.length - 1))];

  return (
    <div className="enterprise-chart-surface">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Readiness trend by supplier, plot, evidence, and export">
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line x1={padding.left} x2={width - padding.right} y1={yFor(tick)} y2={yFor(tick)} stroke="rgba(5,46,22,0.08)" />
            <text x={padding.left - 10} y={yFor(tick) + 4} textAnchor="end" className="enterprise-chart-axis">
              {tick}
            </text>
          </g>
        ))}
        {readinessSeries.map((series, seriesIndex) => (
          <path
            key={series.key}
            className="enterprise-line-path"
            d={linePath(data.map((point, index) => [xFor(index), yFor(point[series.key])]))}
            fill="none"
            stroke={series.color}
            strokeWidth={seriesIndex === 0 ? 3 : 2}
            style={{ animationDelay: `${seriesIndex * 120}ms` }}
          />
        ))}
        {data.map((point, index) => (
          <g key={point.key}>
            <line
              x1={xFor(index)}
              x2={xFor(index)}
              y1={padding.top}
              y2={height - padding.bottom}
              stroke="transparent"
              strokeWidth={Math.max(18, plotWidth / Math.max(data.length, 1))}
              onMouseEnter={() => setHoverIndex(index)}
              onFocus={() => setHoverIndex(index)}
              tabIndex={0}
            />
            {index % Math.max(1, Math.ceil(data.length / 8)) === 0 && (
              <text x={xFor(index)} y={height - 14} textAnchor="middle" className="enterprise-chart-axis">
                {point.label}
              </text>
            )}
          </g>
        ))}
        {hovered && (
          <g className="enterprise-chart-tooltip-svg">
            <line x1={xFor(hoverIndex)} x2={xFor(hoverIndex)} y1={padding.top} y2={height - padding.bottom} stroke="rgba(5,46,22,0.18)" strokeDasharray="4 4" />
            {readinessSeries.map((series) => (
              <circle key={series.key} cx={xFor(hoverIndex)} cy={yFor(hovered[series.key])} r={4} fill={series.color} />
            ))}
          </g>
        )}
      </svg>
      {hovered && (
        <div className="enterprise-chart-tooltip">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">{hovered.label}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {readinessSeries.map((series) => (
              <p key={series.key} className="text-xs font-medium text-zinc-600">
                <span style={{ color: series.color }}>●</span> {series.label}: {hovered[series.key]}%
              </p>
            ))}
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-4">
        {readinessSeries.map((series) => (
          <span key={series.key} className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            <span style={{ color: series.color }}>●</span> {series.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function VelocityBars({ data }: { data: TrendPoint[] }) {
  const max = Math.max(
    ...data.map((point) => point.evidenceUploaded + point.evidenceApproved + point.evidenceRejected + point.evidencePending),
    1,
  );

  return (
    <div className="mt-8 flex h-64 items-end gap-1 overflow-visible">
      {data.map((point, index) => {
        const tooltipAlign =
          index < 2 ? "left-0" : index > data.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2";
        const values = [
          { key: "evidenceApproved", value: point.evidenceApproved, className: "bg-green-800" },
          { key: "evidencePending", value: point.evidencePending, className: "bg-lime-300" },
          { key: "evidenceRejected", value: point.evidenceRejected, className: "bg-red-700" },
          { key: "evidenceUploaded", value: point.evidenceUploaded, className: "bg-zinc-300" },
        ];
        return (
          <div key={point.key} className="group relative flex min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex h-52 w-full max-w-5 flex-col justify-end overflow-hidden rounded-sm bg-zinc-50">
              {values.map((item) => (
                <span
                  key={item.key}
                  className={cn("enterprise-bar-segment block w-full", item.className)}
                  style={{
                    height: `${Math.max(item.value ? 4 : 0, (item.value / max) * 100)}%`,
                    animationDelay: `${index * 22}ms`,
                  }}
                />
              ))}
            </div>
            {index % Math.max(1, Math.ceil(data.length / 5)) === 0 && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">{point.label}</span>
            )}
            <span
              className={cn(
                "pointer-events-none absolute bottom-full z-20 mb-2 hidden max-w-44 rounded-sm bg-white p-3 text-xs font-medium text-zinc-600 opacity-0 shadow-xl transition group-hover:block group-hover:opacity-100",
                tooltipAlign,
              )}
            >
              {point.evidenceUploaded} uploaded · {point.evidenceApproved} approved · {point.evidencePending} pending
            </span>
          </div>
        );
      })}
    </div>
  );
}

function SupplierFunnel({ stages }: { stages: FunnelStage[] }) {
  const max = Math.max(...stages.map((stage) => stage.value), 1);

  return (
    <div className="mt-8 grid gap-3">
      {stages.map((stage, index) => (
        <div key={stage.label} className="enterprise-funnel-row">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">0{index + 1} · {stage.label}</p>
            <p className="mt-1 text-xs font-medium text-zinc-500">{stage.detail}</p>
          </div>
          <div className="relative h-10 overflow-hidden rounded-sm bg-zinc-50">
            <div
              className="absolute inset-y-0 left-0 h-full bg-green-800 transition-all duration-1000 ease-out"
              style={{ width: `${meterWidth(stage.value, max)}%`, animationDelay: `${index * 100}ms` }}
            >
              <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/20 to-transparent animate-pulse" />
            </div>
          </div>
          <p className="space-font text-right text-3xl tracking-tighter">{stage.value.toLocaleString("en")}</p>
        </div>
      ))}
    </div>
  );
}

function AuditTimeline({ data }: { data: TrendPoint[] }) {
  const max = Math.max(...data.map((point) => point.reportsGenerated + point.reportsExported), 1);

  return (
    <div className="mt-8 grid gap-3">
      {data.slice(-8).map((point, index) => (
        <div key={point.key} className="grid grid-cols-[72px_1fr_84px] items-center gap-4">
          <span className="text-xs font-black uppercase tracking-wider text-zinc-300">{point.label}</span>
          <div className="relative h-9 overflow-hidden rounded-full bg-zinc-50">
            <div
              className="absolute inset-y-0 left-0 h-full rounded-full bg-green-800 transition-all duration-1000 ease-out"
              style={{ width: `${meterWidth(point.reportsGenerated + point.reportsExported, max, 3)}%`, animationDelay: `${index * 80}ms` }}
            >
              <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/20 to-transparent animate-pulse" />
            </div>
          </div>
          <span className="text-right text-xs font-medium text-zinc-500">
            {point.reportsGenerated} gen · {point.reportsExported} exp
          </span>
        </div>
      ))}
    </div>
  );
}

function RadarChart({ metrics }: { metrics: RadarMetric[] }) {
  const width = 330;
  const height = 300;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 102;
  const points = metrics.map((metric, index) => {
    const angle = (Math.PI * 2 * index) / metrics.length - Math.PI / 2;
    const valueRadius = (metric.value / 100) * radius;
    return {
      metric,
      x: cx + Math.cos(angle) * valueRadius,
      y: cy + Math.sin(angle) * valueRadius,
      lx: cx + Math.cos(angle) * (radius + 28),
      ly: cy + Math.sin(angle) * (radius + 28),
    };
  });

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-4 h-[300px] w-full" role="img" aria-label="Compliance exposure radar">
      {[25, 50, 75, 100].map((tick) => (
        <circle key={tick} cx={cx} cy={cy} r={(tick / 100) * radius} fill="none" stroke="rgba(5,46,22,0.08)" />
      ))}
      {points.map((point) => (
        <g key={point.metric.label}>
          <line x1={cx} y1={cy} x2={point.lx} y2={point.ly} stroke="rgba(5,46,22,0.08)" />
          <text x={point.lx} y={point.ly} textAnchor="middle" className="enterprise-chart-axis">
            {point.metric.label}
          </text>
        </g>
      ))}
      <polygon
        className="enterprise-radar-polygon"
        points={points.map((point) => `${point.x},${point.y}`).join(" ")}
        fill="rgba(22,101,52,0.18)"
        stroke="#166534"
        strokeWidth={2}
      />
      {points.map((point) => (
        <circle key={`${point.metric.label}-point`} cx={point.x} cy={point.y} r={4} fill="#d8f59c" stroke="#166534" />
      ))}
    </svg>
  );
}

function RiskTimeline({ changes }: { changes: WorkspaceAnalytics["riskChanges"] }) {
  if (!changes.length) {
    return <p className="mt-8 rounded-sm bg-zinc-50 p-5 text-sm font-medium text-zinc-500">No increasing risk events have been recorded yet.</p>;
  }

  return (
    <div className="mt-8 grid gap-3">
      {changes.map((change, index) => (
        <div key={`${change.label}-${index}`} className="grid gap-3 border-t border-zinc-100 py-4 md:grid-cols-12 md:items-center">
          <span className="text-xs font-black uppercase tracking-wider text-zinc-300 md:col-span-1">0{index + 1}</span>
          <div className="md:col-span-5">
            <p className="text-lg font-medium tracking-tighter">{change.label}</p>
            <p className="mt-1 text-xs font-medium text-zinc-500">{change.detail}</p>
          </div>
          <span className={cn("text-xs font-black uppercase tracking-wider md:col-span-2", change.direction === "increase" ? "text-red-700" : "text-green-800")}>
            {change.direction}
          </span>
          <div className="relative h-2 rounded-full bg-zinc-100 md:col-span-3">
            <div className="absolute inset-y-0 left-0 h-full rounded-full bg-green-800 transition-all duration-1000 ease-out" style={{ width: `${meterWidth(change.score, 100)}%` }}>
              <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/20 to-transparent animate-pulse" />
            </div>
          </div>
          <span className="text-right text-xs font-medium text-zinc-400 md:col-span-1">{change.time}</span>
        </div>
      ))}
    </div>
  );
}

function CommodityFlow({ nodes, links }: { nodes: FlowNode[]; links: FlowLink[] }) {
  const max = Math.max(...nodes.map((node) => node.value), 1);
  const positions = nodes.map((node, index) => ({
    node,
    x: 60 + index * 112,
    y: index % 2 ? 178 : 92,
  }));

  const positionFor = (id: string) => positions.find((item) => item.node.id === id) || positions[0];

  return (
    <svg viewBox="0 0 680 270" className="mt-8 min-h-[270px] w-full" role="img" aria-label="Commodity flow from supplier to export">
      {links.map((link, index) => {
        const from = positionFor(link.from);
        const to = positionFor(link.to);
        const midX = (from.x + to.x) / 2;
        return (
          <path
            key={`${link.from}-${link.to}`}
            className="enterprise-flow-path"
            d={`M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`}
            fill="none"
            stroke="rgba(216,245,156,0.48)"
            strokeWidth={Math.max(1.5, link.value + 1)}
            style={{ animationDelay: `${index * 140}ms` }}
          />
        );
      })}
      {positions.map(({ node, x, y }, index) => (
        <g key={node.id} className="enterprise-flow-node" style={{ animationDelay: `${index * 90}ms` }}>
          <circle cx={x} cy={y} r={24 + (node.value / max) * 14} fill="rgba(216,245,156,0.12)" stroke="rgba(216,245,156,0.5)" />
          <circle cx={x} cy={y} r={5} fill="#d8f59c" />
          <text x={x} y={y + 54} textAnchor="middle" fill="rgba(236,255,208,0.72)" className="enterprise-flow-label">
            {node.label}
          </text>
          <text x={x} y={y - 38} textAnchor="middle" fill="#fff" className="enterprise-flow-value">
            {node.value}
          </text>
        </g>
      ))}
    </svg>
  );
}

function WorkspacePulse({ analytics }: { analytics: WorkspaceAnalytics }) {
  const items = [
    ["Activity", analytics.pulse.activityVolume],
    ["Evidence", analytics.pulse.evidenceVelocity],
    ["AI use", analytics.pulse.aiUtilization],
    ["Movement", analytics.pulse.readinessMovement],
  ] as const;

  return (
    <div className="mt-8 grid grid-cols-2 gap-4">
      {items.map(([label, value], index) => (
        <div key={label} className="rounded-sm bg-zinc-50 p-5">
          <div className="enterprise-pulse-dot" style={{ animationDelay: `${index * 160}ms` }} />
          <p className="mt-5 text-xs font-black uppercase tracking-[0.16em] text-zinc-400">{label}</p>
          <p className="mt-3 space-font text-4xl tracking-tighter"><CountUp value={value} /></p>
        </div>
      ))}
    </div>
  );
}

// ACTIVITY_LABELS replaced with shared humanizeAction from lib/report-pdf



function ActivityStream({ activity }: { activity: ActivityRecord[] }) {
  return (
    <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {activity.slice(0, 8).map((event, index) => (
        <div key={`${event.action}-${event.time}-${index}`} className="rounded-sm bg-zinc-50 p-4">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">{event.time.slice(0, 10)}</p>
          <p className="mt-3 text-lg font-medium tracking-tighter">{humanizeAction(event.action)}</p>
          <p className="mt-2 text-xs font-medium leading-relaxed text-zinc-500">{event.target}</p>
        </div>
      ))}
      {!activity.length && <p className="rounded-sm bg-zinc-50 p-4 text-sm font-medium text-zinc-500">No corridor activity yet.</p>}
    </div>
  );
}

function AIKpis({ analytics }: { analytics: WorkspaceAnalytics }) {
  const metrics = [
    ["Files processed", analytics.aiPerformance.filesProcessed],
    ["Success rate", `${analytics.aiPerformance.successRate}%`],
    ["Failures", analytics.aiPerformance.failures],
    ["Avg confidence", `${analytics.aiPerformance.averageConfidence}%`],
  ];

  return (
    <div className="mt-8 grid grid-cols-2 gap-3">
      {metrics.map(([label, value]) => (
        <div key={label} className="rounded-sm bg-zinc-50 p-4">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">{label}</p>
          <p className="mt-4 space-font text-3xl tracking-tighter">{value}</p>
        </div>
      ))}
    </div>
  );
}

function QueueBars({ items }: { items: Array<{ label: string; value: number }> }) {
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <div className="mt-8 grid gap-3">
      {items.map((item, index) => (
        <div key={item.label} className="grid grid-cols-[88px_1fr_42px] items-center gap-3">
          <span className="truncate text-xs font-black uppercase tracking-wider text-zinc-400">{item.label}</span>
          <div className="relative h-9 overflow-hidden rounded-full bg-zinc-50">
            <div className="absolute inset-y-0 left-0 h-full rounded-full bg-green-800 transition-all duration-1000 ease-out" style={{ width: `${meterWidth(item.value, max)}%`, animationDelay: `${index * 100}ms` }}>
              <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/20 to-transparent animate-pulse" />
            </div>
          </div>
          <span className="space-font text-right text-2xl tracking-tighter">{item.value}</span>
        </div>
      ))}
    </div>
  );
}

function RadialProgress({ value, label }: { value: number; label: string }) {
  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, value));

  return (
    <div className="center-item flex-col">
      <svg viewBox="0 0 180 180" className="size-44" role="img" aria-label={`${label}: ${pct}%`}>
        <circle cx="90" cy="90" r={radius} fill="none" stroke="rgba(5,46,22,0.08)" strokeWidth="12" />
        <circle
          className="enterprise-radial"
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke="#166534"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (pct / 100) * circumference}
          transform="rotate(-90 90 90)"
        />
        <text x="90" y="96" textAnchor="middle" className="enterprise-radial-value">
          {pct}%
        </text>
      </svg>
      <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">{label}</p>
    </div>
  );
}

function GrowthMiniChart({ data }: { data: TrendPoint[] }) {
  const latest = data.at(-1);
  const rows: Array<{ label: string; value: number; values: number[] }> = [
    { label: "Suppliers", value: latest?.suppliers ?? 0, values: data.map((point) => point.suppliers) },
    { label: "Plots", value: latest?.plots ?? 0, values: data.map((point) => point.plots) },
    { label: "Evidence", value: latest?.documents ?? 0, values: data.map((point) => point.documents) },
    { label: "Reports", value: latest?.reports ?? 0, values: data.map((point) => point.reports) },
  ];

  return (
    <div className="mt-8 grid gap-4">
      {rows.map((row, index) => (
        <div key={row.label} className="grid grid-cols-[90px_1fr_48px] items-center gap-3">
          <span className="text-xs font-black uppercase tracking-wider text-zinc-400">{row.label}</span>
          <Sparkline data={row.values} delay={index * 120} />
          <span className="space-font text-right text-2xl tracking-tighter">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

function Sparkline({ data, delay }: { data: number[]; delay: number }) {
  const width = 160;
  const height = 42;
  const max = Math.max(...data, 1);
  const path = linePath(data.map((value, index) => [
    (index / Math.max(data.length - 1, 1)) * width,
    height - (value / max) * (height - 6) - 3,
  ]));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-11 w-full">
      <path className="enterprise-line-path" d={path} fill="none" stroke="#166534" strokeWidth={2} style={{ animationDelay: `${delay}ms` }} />
    </svg>
  );
}

function RoiGrid({ analytics }: { analytics: WorkspaceAnalytics }) {
  const items = [
    ["Est. hours saved", analytics.roi.hoursSaved],
    ["Evidence processed", analytics.roi.evidenceProcessed],
    ["Audits accelerated", analytics.roi.auditsAccelerated],
    ["Export packs", analytics.roi.exportPacksDelivered],
  ];

  return (
    <div className="mt-8 grid grid-cols-2 gap-3">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-sm bg-zinc-50 p-4">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">{label}</p>
          <p className="mt-4 space-font text-3xl tracking-tighter"><CountUp value={Number(value)} /></p>
        </div>
      ))}
    </div>
  );
}

function CountUp({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 800;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setDisplay(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return display.toLocaleString("en");
}

function linePath(points: Array<[number, number]>) {
  if (!points.length) return "";
  return points.map(([x, y], index) => `${index ? "L" : "M"} ${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
}
