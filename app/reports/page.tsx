import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { EvidenceFunnel, EnterpriseTimeline } from "@/components/saas/CinematicDataViz";
import { ExportButtons } from "@/components/saas/ExportButtons";
import { ReportBuilder } from "@/components/saas/ProductState";
import { humanizeReportType, humanizeReportStatus } from "@/lib/labels";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Reports and Audit Packs",
  description:
    "Generate buyer-ready evidence reports, export audit packs, and review report history from live workspace records.",
  robots: { index: false, follow: false },
};

export default async function ReportsPage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);

  return (
    <AppShell active="/reports">
      <PageHeader
        eyebrow="Audit packs"
        title="Turn live evidence into buyer-ready reports."
        copy="Generate due diligence statements, evidence indexes, plot registers, and AI extraction appendices from your workspace data."
      />
      <section className="mb-6 grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <EvidenceFunnel
            suppliers={data.suppliers}
            plots={data.plots}
            documents={data.documents}
            reports={data.reports}
          />
        </div>
        <div className="xl:col-span-5">
          <EnterpriseTimeline activity={data.activity} reports={data.reports} />
        </div>
      </section>
      <section className="mb-6 rounded-sm bg-white p-6">
        <p className="text-sm text-zinc-400">Export history</p>
        <div className="mt-6 grid gap-3">
          {data.reports.map((report) => (
            <div
              key={report.id}
              className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12"
            >
              <span className="md:col-span-4">{report.title}</span>
              <span className="text-zinc-500 md:col-span-2">{humanizeReportType(report.type)}</span>
              <span className="md:col-span-2">{humanizeReportStatus(report.status)}</span>
              <span className="text-zinc-500 md:col-span-3">{report.generatedAt}</span>
              <span className="text-right text-green-800 md:col-span-1">
                {report.evidenceCount}
              </span>
            </div>
          ))}
          {!data.reports.length && (
            <p className="border-t border-zinc-100 pt-4 text-sm font-medium text-zinc-500">
              No audit packs have been generated for this workspace yet.
            </p>
          )}
        </div>
      </section>
      <section className="mb-6 rounded-sm bg-white p-6">
        <p className="text-sm text-zinc-400">Workspace exports</p>
        <h2 className="mt-2 text-3xl font-medium tracking-tighter">Professional reports and data exports</h2>
        <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
          Branded compliance documents, audit packs, and raw data exports — all scoped to this workspace.
        </p>
        <div className="mt-6">
          <ExportButtons />
        </div>
      </section>
      <ReportBuilder suppliers={data.suppliers} plots={data.plots} documents={data.documents} />
    </AppShell>
  );
}
