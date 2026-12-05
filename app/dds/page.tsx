import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  FilePlus2,
  Globe2,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { AppShell, MetricCard, PageHeader } from "@/components/saas/AppShell";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { isTracesNtLiveEnabled } from "@/lib/traces-nt";
import { getPrisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "DDS / EUDR",
  description: "Due Diligence Statement management and EUDR compliance hub.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DDSHubPage() {
  const user = await requireUser();

  const [data, configured] = await Promise.all([
    getWorkspaceData(user.workspaceId),
    Promise.resolve(isTracesNtLiveEnabled()),
  ]);

  // DDS submission audit log entries
  const prisma = getPrisma();
  const ddsSubmissions = await prisma.auditLog.findMany({
    where: {
      workspaceId: user.workspaceId,
      action: "dds_submitted",
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  const eudrDeadline = new Date("2026-12-30T00:00:00Z");
  const daysLeft = Math.max(0, Math.ceil((eudrDeadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  const readiness = data.metrics.workspaceReadiness ?? 0;
  const isReady = readiness >= 80;

  // Readiness checklist
  const checklist = [
    {
      label: "Evidence coverage ≥ 80%",
      done: isReady,
      href: "/evidence",
      detail: `Currently ${readiness}% — ${isReady ? "on track" : `need ${80 - readiness}% more`}`,
    },
    {
      label: `All plots mapped (${data.plots.length} plots)`,
      done: data.plots.length > 0,
      href: "/plots",
      detail: data.plots.length > 0 ? "GPS coordinates uploaded" : "Upload plot boundaries",
    },
    {
      label: `Supplier coverage (${data.suppliers.length} suppliers)`,
      done: data.suppliers.length > 0,
      href: "/suppliers",
      detail: data.suppliers.length > 0 ? "Suppliers in system" : "Add your suppliers",
    },
    {
      label: "TRACES NT connected",
      done: configured,
      href: "/settings",
      detail: configured ? "Live submission ready" : "Add credentials in Settings",
    },
  ];

  const completedChecks = checklist.filter((c) => c.done).length;

  return (
    <AppShell active="/dds">
      <PageHeader
        eyebrow="EUDR Compliance"
        title="DDS / EUDR Hub"
        copy="Manage your EU Deforestation Regulation Due Diligence Statements. Review, approve and submit to TRACES NT."
        action={
          <Link
            href="/dds/review"
            className="inline-flex items-center gap-2 rounded-full bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
          >
            <FilePlus2 className="size-4" />
            Generate DDS
          </Link>
        }
      />

      {/* Countdown banner */}
      <div className={`mb-6 flex items-start gap-4 rounded-2xl border p-5 ${
        daysLeft < 60
          ? "border-red-200 bg-red-50"
          : daysLeft < 180
          ? "border-orange-200 bg-orange-50"
          : "border-green-200 bg-green-50"
      }`}>
        <div className={`flex size-10 items-center justify-center rounded-full ${
          daysLeft < 60 ? "bg-red-100" : daysLeft < 180 ? "bg-orange-100" : "bg-green-100"
        }`}>
          <Clock className={`size-5 ${daysLeft < 60 ? "text-red-600" : daysLeft < 180 ? "text-orange-600" : "text-green-700"}`} />
        </div>
        <div>
          <p className={`text-sm font-semibold ${
            daysLeft < 60 ? "text-red-900" : daysLeft < 180 ? "text-orange-900" : "text-green-900"
          }`}>
            {daysLeft} days until EUDR deadline — 30 December 2026
          </p>
          <p className={`text-sm ${daysLeft < 60 ? "text-red-700" : daysLeft < 180 ? "text-orange-700" : "text-green-700"}`}>
            {isReady
              ? "Your workspace meets the 80% evidence readiness threshold. You can submit your DDS."
              : `Evidence readiness is ${readiness}% — you need at least 80% to submit a compliant DDS.`}
          </p>
        </div>
        <Link
          href="/dds/review"
          className={`ml-auto shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${
            daysLeft < 60
              ? "bg-red-600 text-white hover:bg-red-700"
              : daysLeft < 180
              ? "bg-orange-600 text-white hover:bg-orange-700"
              : "bg-green-700 text-white hover:bg-green-800"
          }`}
        >
          Review DDS
          <ArrowRight className="size-4" />
        </Link>
      </div>

      {/* Draft-only banner when TRACES not configured */}
      {!configured && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-bold text-amber-900">DRAFT ONLY — NOT SUBMITTED TO TRACES NT</p>
          <p className="mt-1 text-xs text-amber-700">TRACES NT credentials are not configured in this environment. DDS generation produces a draft for internal review only — no regulatory filing has occurred and no TRACES reference or receipt exists. Configure TRACES_NT_CLIENT_ID and TRACES_NT_CLIENT_SECRET to enable live submission.</p>
        </div>
      )}

      {/* Metrics */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label="Evidence Readiness"
          value={`${readiness}%`}
          detail="minimum 80% required"
          tone={isReady ? "light" : "dark"}
        />
        <MetricCard label="Suppliers" value={String(data.suppliers.length)} detail="under due diligence" />
        <MetricCard label="Plots Mapped" value={String(data.plots.length)} detail="GPS boundaries" />
        <MetricCard label="DDS Submitted" value={String(ddsSubmissions.length)} detail="total submissions" />
      </div>

      <div className="grid gap-8 lg:grid-cols-3">

        {/* Readiness checklist + actions */}
        <div className="lg:col-span-2 space-y-6">

          {/* Pre-submission checklist */}
          <section>
            <h2 className="mb-4 text-base font-semibold text-zinc-900">
              Pre-Submission Checklist
              <span className="ml-2 text-sm font-normal text-zinc-400">
                {completedChecks}/{checklist.length} complete
              </span>
            </h2>
            <div className="overflow-hidden rounded-xl border border-zinc-100 bg-white shadow-sm">
              {checklist.map((item, i) => (
                <Link
                  key={i}
                  href={item.href}
                  className="flex items-center gap-4 border-b border-zinc-50 px-5 py-4 last:border-0 hover:bg-zinc-50/60"
                >
                  <div className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                    item.done ? "bg-green-100" : "bg-zinc-100"
                  }`}>
                    {item.done ? (
                      <CheckCircle2 className="size-4 text-green-600" />
                    ) : (
                      <AlertCircle className="size-4 text-zinc-400" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${item.done ? "text-zinc-900" : "text-zinc-600"}`}>
                      {item.label}
                    </p>
                    <p className="text-xs text-zinc-400">{item.detail}</p>
                  </div>
                  {!item.done && (
                    <ArrowRight className="size-4 shrink-0 text-zinc-300" />
                  )}
                </Link>
              ))}
            </div>
          </section>

          {/* Key actions */}
          <section>
            <h2 className="mb-4 text-base font-semibold text-zinc-900">Key Actions</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                href="/dds/review"
                className="flex items-start gap-4 rounded-xl border border-zinc-100 bg-white p-5 shadow-sm hover:border-green-200 hover:shadow-md transition-all"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-50">
                  <FilePlus2 className="size-5 text-green-700" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">Generate & Submit DDS</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    AI generates your Due Diligence Statement narrative ready for TRACES NT.
                  </p>
                </div>
              </Link>

              <Link
                href="/evidence"
                className="flex items-start gap-4 rounded-xl border border-zinc-100 bg-white p-5 shadow-sm hover:border-green-200 hover:shadow-md transition-all"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50">
                  <ShieldCheck className="size-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">Review Evidence</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Ensure all supplier certificates and geo-data are validated.
                  </p>
                </div>
              </Link>

              <Link
                href="/plots"
                className="flex items-start gap-4 rounded-xl border border-zinc-100 bg-white p-5 shadow-sm hover:border-green-200 hover:shadow-md transition-all"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50">
                  <Globe2 className="size-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">Manage Plot Boundaries</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Upload GPS coordinates and GFW deforestation risk assessments.
                  </p>
                </div>
              </Link>

              <Link
                href="/settings"
                className="flex items-start gap-4 rounded-xl border border-zinc-100 bg-white p-5 shadow-sm hover:border-green-200 hover:shadow-md transition-all"
              >
                <div className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                  configured ? "bg-green-50" : "bg-zinc-50"
                }`}>
                  <Settings className={`size-5 ${configured ? "text-green-600" : "text-zinc-400"}`} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    TRACES NT Settings
                    {configured && (
                      <span className="ml-2 rounded-full bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-700">
                        Connected
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {configured
                      ? "Live submission to EU Commission enabled."
                      : "Add TRACES NT API credentials to enable live submission."}
                  </p>
                </div>
              </Link>
            </div>
          </section>
        </div>

        {/* Right: submission history */}
        <div>
          <h2 className="mb-4 text-base font-semibold text-zinc-900">Submission History</h2>

          {ddsSubmissions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 py-10 text-center">
              <FileCheck2 className="mb-3 size-7 text-zinc-300" />
              <p className="text-sm font-medium text-zinc-600">No submissions yet</p>
              <p className="mt-1 text-xs text-zinc-400">
                Your DDS submission history will appear here.
              </p>
              <Link
                href="/dds/review"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800"
              >
                <FilePlus2 className="size-3.5" />
                Submit First DDS
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {ddsSubmissions.map((sub) => {
                const meta = sub.metadata as Record<string, unknown> | null;
                return (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-zinc-100 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileCheck2 className="size-4 text-green-600 shrink-0" />
                        <span className="text-sm font-medium text-zinc-900">DDS Submitted</span>
                      </div>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        meta?.status === "approved"
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-blue-200 bg-blue-50 text-blue-700"
                      }`}>
                        {String(meta?.status ?? "submitted")}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      {sub.createdAt.toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "UTC",
                      })}
                    </p>
                    {meta?.referenceNumber != null && (
                      <p className="mt-1 font-mono text-xs text-zinc-500">
                        Ref: {String(meta.referenceNumber)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
