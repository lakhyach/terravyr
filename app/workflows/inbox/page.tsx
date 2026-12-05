import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  Clock,
  FileCheck2,
  Users,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { AppShell, MetricCard, PageHeader } from "@/components/saas/AppShell";
import { requireUser } from "@/lib/session";
import { getWorkflowInbox, getWorkflowInstances } from "@/lib/workflows";

export const metadata: Metadata = {
  title: "Workflow Inbox",
  description: "Approval tasks, review assignments, and workflow queue.",
  robots: { index: false, follow: false },
};

const WORKFLOW_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dds_approval: FileCheck2,
  evidence_validation: ShieldCheck,
  supplier_onboarding: Users,
  risk_override: AlertTriangle,
};

const WORKFLOW_LABELS: Record<string, string> = {
  dds_approval: "DDS Approval",
  evidence_validation: "Evidence Validation",
  supplier_onboarding: "Supplier Onboarding",
  risk_override: "Risk Override",
};

const STATUS_COLOR: Record<string, string> = {
  active: "bg-blue-100 text-blue-700 border-blue-200",
  approved: "bg-green-100 text-green-700 border-green-200",
  rejected: "bg-red-100 text-red-700 border-red-200",
  cancelled: "bg-zinc-100 text-zinc-500 border-zinc-200",
  expired: "bg-orange-100 text-orange-700 border-orange-200",
};

function formatDueDate(dueAt: Date | null): { label: string; urgent: boolean } {
  if (!dueAt) return { label: "No deadline", urgent: false };
  const hours = (dueAt.getTime() - Date.now()) / (1000 * 60 * 60);
  if (hours < 0) return { label: "Overdue", urgent: true };
  if (hours < 24) return { label: `Due in ${Math.ceil(hours)}h`, urgent: true };
  if (hours < 72) return { label: `Due in ${Math.ceil(hours / 24)} days`, urgent: false };
  return { label: dueAt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }), urgent: false };
}

export default async function WorkflowInboxPage() {
  const user = await requireUser();

  const [inbox, recentInstances] = await Promise.all([
    getWorkflowInbox({ workspaceId: user.workspaceId, userRole: user.role }),
    getWorkflowInstances({ workspaceId: user.workspaceId }),
  ]);

  const activeCount = recentInstances.filter(i => i.status === "active").length;
  const approvedCount = recentInstances.filter(i => i.status === "approved").length;
  const overdueCount = inbox.filter(i => i.dueAt && i.dueAt < new Date()).length;

  return (
    <AppShell active="/workflows/inbox">
      <PageHeader
        eyebrow="Approval Workflows"
        title="Workflow Inbox"
        copy="Review and approve compliance artifacts assigned to your role."
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="Assigned to Me" value={String(inbox.length)} detail="pending reviews" />
        <MetricCard label="Overdue" value={String(overdueCount)} detail="past SLA deadline" tone={overdueCount > 0 ? "dark" : "light"} />
        <MetricCard label="Active Workflows" value={String(activeCount)} detail="in progress" />
        <MetricCard label="Completed (30d)" value={String(approvedCount)} detail="approved workflows" />
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* My inbox */}
        <div className="lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-zinc-900">
            My Approvals Needed
            {inbox.length > 0 && (
              <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">
                {inbox.length}
              </span>
            )}
          </h2>

          {inbox.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 py-12 text-center">
              <CheckCircle2 className="mb-3 size-8 text-green-500" />
              <p className="text-sm font-medium text-zinc-600">All caught up</p>
              <p className="mt-1 text-xs text-zinc-400">No approvals assigned to your role</p>
            </div>
          ) : (
            <div className="space-y-3">
              {inbox.map((item) => {
                const due = formatDueDate(item.dueAt);
                const Icon = WORKFLOW_ICONS[item.workflowType] ?? FileCheck2;
                return (
                  <div
                    key={`${item.instanceId}-${item.stepName}`}
                    className="flex items-center gap-4 rounded-xl border border-zinc-100 bg-white p-4 shadow-sm"
                  >
                    <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${due.urgent ? "bg-red-100" : "bg-green-50"}`}>
                      <Icon className={`size-5 ${due.urgent ? "text-red-600" : "text-green-700"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-zinc-900">
                        {WORKFLOW_LABELS[item.workflowType] ?? item.workflowType}
                      </p>
                      <p className="text-xs text-zinc-500">{item.stepName}</p>
                      <p className="text-xs text-zinc-400">
                        {item.entityType}: {item.entityId.slice(0, 8)}…
                      </p>
                    </div>
                    <div className="text-right">
                      <span className={`text-xs font-semibold ${due.urgent ? "text-red-600" : "text-zinc-400"}`}>
                        {due.label}
                      </span>
                    </div>
                    <Link
                      href={`/workflows/${item.instanceId}`}
                      className="ml-2 shrink-0 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      Review
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent workflow activity */}
        <div>
          <h2 className="mb-4 text-base font-semibold text-zinc-900">Recent Workflows</h2>
          <div className="space-y-2">
            {recentInstances.slice(0, 10).map((instance) => {
              const Icon = WORKFLOW_ICONS[instance.templateId.replace("builtin:", "")] ?? FileCheck2;
              return (
                <Link
                  key={instance.id}
                  href={`/workflows/${instance.id}`}
                  className="flex items-center gap-3 rounded-lg border border-zinc-100 bg-white p-3 shadow-sm hover:border-green-200"
                >
                  <Icon className="size-4 shrink-0 text-zinc-400" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-zinc-800 truncate">
                      {WORKFLOW_LABELS[instance.templateId.replace("builtin:", "")] ?? instance.templateId}
                    </p>
                    <p className="text-[10px] text-zinc-400">
                      {instance.entityType} · {instance.entityId.slice(0, 8)}…
                    </p>
                  </div>
                  <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${STATUS_COLOR[instance.status] ?? STATUS_COLOR.active}`}>
                    {instance.status}
                  </span>
                </Link>
              );
            })}

            {recentInstances.length === 0 && (
              <p className="text-sm text-zinc-400">No workflows started yet.</p>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
