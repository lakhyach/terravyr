import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { EnterpriseTimeline } from "@/components/saas/CinematicDataViz";
import { ExportButtonsCompact } from "@/components/saas/ExportButtons";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { humanizeAction } from "@/lib/labels";

function formatActivityTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function formatAuditRowNum(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export const metadata: Metadata = {
  title: "Activity",
  description:
    "Review the workspace activity trail for supplier changes, plot updates, evidence uploads, AI events, and audit-pack exports.",
  robots: { index: false, follow: false },
};

export default async function ActivityPage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);

  return (
    <AppShell active="/activity">
      <PageHeader
        eyebrow="Activity tracking"
        title="A complete operating trail for every evidence decision."
        copy="Review notifications, reviewer actions, AI activity, exports, billing events, and system deliveries from one institutional-grade log."
      />
      <section className="mb-6 rounded-sm bg-white p-6">
        <p className="text-sm text-zinc-400">Activity &amp; audit exports</p>
        <h2 className="mt-2 text-3xl font-medium tracking-tighter">Download activity data</h2>
        <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
          Export the workspace activity trail as a branded PDF report or raw CSV for compliance review.
        </p>
        <div className="mt-5">
          <ExportButtonsCompact />
        </div>
      </section>
      <div className="mb-6">
        <EnterpriseTimeline activity={data.activity} reports={data.reports} />
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <section className="rounded-sm bg-green-950 p-6 text-white xl:col-span-4">
          <p className="text-sm text-green-100/60">Notifications</p>
          <div className="mt-8 grid gap-4">
            {data.notifications.map((notification) => (
              <div key={notification.id} className="rounded-sm bg-white/10 p-4">
                <div className="flex justify-between gap-4 text-xs text-green-100/50">
                  <span className="uppercase tracking-wider">{notification.severity === "active" ? "Unread" : "Read"}</span>
                  <span>{notification.time}</span>
                </div>
                <h3 className="mt-4 text-xl font-medium tracking-tighter">
                  {notification.title}
                </h3>
                <p className="mt-2 text-sm font-medium leading-relaxed text-green-50/70">
                  {notification.body}
                </p>
              </div>
            ))}
            {!data.notifications.length && (
              <p className="rounded-sm bg-white/10 p-4 text-sm font-medium text-green-50/70">
                No notifications have been generated yet.
              </p>
            )}
          </div>
        </section>
        <section className="rounded-sm bg-white p-6 xl:col-span-8">
          <p className="text-sm text-zinc-400">Audit log</p>
          <div className="mt-6 grid gap-3">
            {data.activity.map((event, index) => (
              <div
                key={`${event.object}-${event.time}-${index}`}
                className="grid gap-3 border-t border-zinc-100 py-5 text-sm font-medium md:grid-cols-12"
              >
                <span className="text-zinc-300 md:col-span-1">{formatAuditRowNum(index)}</span>
                <span className="md:col-span-2">{event.actor}</span>
                <span className="text-zinc-600 md:col-span-3">{humanizeAction(event.action)}</span>
                <span className="md:col-span-3">{event.target}</span>
                <span className="text-zinc-400 md:col-span-2">{formatActivityTime(event.time)}</span>
                <span className="text-right text-zinc-300 md:col-span-1">{event.ip === "server" ? "Platform" : event.ip}</span>
              </div>
            ))}
            {!data.activity.length && (
              <p className="border-t border-zinc-100 py-5 text-sm font-medium text-zinc-500">
                Workspace activity will appear after users create, upload, export, or bill records.
              </p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
