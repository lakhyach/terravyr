"use client";

import { useState } from "react";
import { Download, FileText, FileSpreadsheet, Activity, Users, ShieldCheck, BarChart3 } from "lucide-react";

interface Export {
  href: string;
  label: string;
  description: string;
  format: string;
  icon: React.ComponentType<{ className?: string }>;
}

const EXPORTS: Export[] = [
  {
    href: "/api/exports/suppliers",
    label: "Suppliers",
    description: "Supplier register with risk and readiness",
    format: "CSV",
    icon: FileText,
  },
  {
    href: "/api/exports/plots",
    label: "Plot Register",
    description: "Production plots with geolocation and risk",
    format: "CSV",
    icon: FileText,
  },
  {
    href: "/api/exports/evidence",
    label: "Evidence",
    description: "Document index with AI confidence scores",
    format: "CSV",
    icon: FileText,
  },
  {
    href: "/api/exports/activity",
    label: "Activity History",
    description: "Human-readable workspace event log",
    format: "CSV",
    icon: Activity,
  },
  {
    href: "/api/exports/audit",
    label: "Audit Log",
    description: "Complete compliance audit trail",
    format: "CSV",
    icon: ShieldCheck,
  },
  {
    href: "/api/exports/members",
    label: "Members",
    description: "Team roster with roles and access levels",
    format: "CSV",
    icon: Users,
  },
];

const PDF_EXPORTS: Export[] = [
  {
    href: "/api/exports/audit-pack",
    label: "Audit Pack",
    description: "Full compliance audit pack with executive summary",
    format: "PDF",
    icon: FileText,
  },
  {
    href: "/api/exports/suppliers/pdf",
    label: "Supplier Summary",
    description: "Supplier readiness report with risk analysis",
    format: "PDF",
    icon: FileText,
  },
  {
    href: "/api/exports/compliance",
    label: "Compliance Report",
    description: "EUDR readiness assessment with recommendations",
    format: "PDF",
    icon: ShieldCheck,
  },
  {
    href: "/api/exports/activity/pdf",
    label: "Activity Report",
    description: "Branded activity history with verification",
    format: "PDF",
    icon: Activity,
  },
  {
    href: "/api/exports/workspace",
    label: "Full Workspace Export",
    description: "All data in one multi-sheet spreadsheet",
    format: "XLSX",
    icon: FileSpreadsheet,
  },
];

function ExportCard({ export: exp, loading, onDownload }: { export: Export; loading: boolean; onDownload: (href: string) => void }) {
  const { href, label, description, format, icon: Icon } = exp;
  const isDownloading = loading;

  return (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onDownload(href);
      }}
      className="group flex flex-col gap-3 rounded-sm border border-zinc-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-green-900 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className="size-4 text-zinc-400 group-hover:text-green-900" />
          <span className="text-xs font-black uppercase tracking-wider text-zinc-700 group-hover:text-green-900">
            {label}
          </span>
        </div>
        <span className="shrink-0 rounded-sm bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-500">
          {format}
        </span>
      </div>
      <p className="text-xs font-medium text-zinc-400 group-hover:text-zinc-600">{description}</p>
      <div className="mt-auto flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-zinc-300 group-hover:text-green-900">
        <Download className="size-3" />
        {isDownloading ? "Preparing..." : "Download"}
      </div>
    </a>
  );
}

export function ExportButtons() {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleDownload(href: string) {
    setDownloading(href);
    setErrorMsg(null);
    try {
      const resp = await fetch(href);
      if (!resp.ok) {
        if (resp.status === 402) {
          let hint = "Your workspace has reached its monthly export limit.";
          try {
            const body = await resp.json();
            if (body?.details?.upgradeHint) hint = body.details.upgradeHint;
            else if (body?.error) hint = body.error;
          } catch {
            // ignore JSON parse failure
          }
          setErrorMsg(hint);
        } else {
          setErrorMsg(`Export failed (${resp.status}). Please try again.`);
        }
        return;
      }
      const blob = await resp.blob();
      const cd = resp.headers.get("content-disposition") ?? "";
      const match = cd.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? `terravyr-export.${href.endsWith("pdf") ? "pdf" : href.includes("workspace") ? "xlsx" : "csv"}`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="grid gap-8">
      {errorMsg && (
        <div className="flex items-start gap-3 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span className="shrink-0 font-bold">Export limit reached —</span>
          <span>{errorMsg}</span>
          <button
            onClick={() => setErrorMsg(null)}
            className="ml-auto shrink-0 text-red-400 hover:text-red-600"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}
      <div>
        <p className="mb-4 text-xs font-black uppercase tracking-wider text-zinc-400">
          Professional Documents &amp; Reports
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {PDF_EXPORTS.map((exp) => (
            <ExportCard
              key={exp.href}
              export={exp}
              loading={downloading === exp.href}
              onDownload={handleDownload}
            />
          ))}
        </div>
      </div>
      <div>
        <p className="mb-4 text-xs font-black uppercase tracking-wider text-zinc-400">
          Raw Data Exports (CSV)
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {EXPORTS.map((exp) => (
            <ExportCard
              key={exp.href}
              export={exp}
              loading={downloading === exp.href}
              onDownload={handleDownload}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ExportButtonsCompact() {
  const allExports = [...PDF_EXPORTS.slice(0, 3), ...EXPORTS.slice(0, 3)];
  return (
    <div className="flex flex-wrap gap-3">
      {allExports.map(({ href, label, format, icon: Icon }) => (
        <a
          key={href}
          href={href}
          className="center-item gap-2 rounded-sm border border-zinc-200 bg-white px-4 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-700 transition-all hover:-translate-y-0.5 hover:border-green-900 hover:text-green-900"
        >
          <Icon className="size-3.5" />
          {label}
          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-400">{format}</span>
        </a>
      ))}
    </div>
  );
}
