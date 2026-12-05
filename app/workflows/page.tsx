import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  FileCheck2,
  GitBranch,
  Inbox,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AppShell, MetricCard, PageHeader } from "@/components/saas/AppShell";
import { requireUser } from "@/lib/session";
import { getWorkflowInbox, getWorkflowInstances, BUILT_IN_WORKFLOWS, type WorkflowType } from "@/lib/workflows";

export const metadata: Metadata = {
  title: "Workflows",
  description: "Compliance approval workflows — DDS approval, evidence validation, supplier onboarding.",
  robots: { index: false, follow: false },
};

const WORKFLOW_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dds_approval: FileCheck2,
  evidence_validation: ShieldCheck,
  supplier_onboarding: Users,
  risk_override: AlertTriangle,
};

const STATUS_COLOR: Record<string, string> = {
  active: "bg-blue-100 text-blue-700 border-blue-200",
  approved: "bg-green-100 text-green-700 border-green-200",
  rejected: "bg-red-100 text-red-700 border-red-200",
  cancelled: "bg-zinc-100 text-zinc-500 border-zinc-200",
  expired: "bg-orange-100 text-orange-700 border-orange-200",
};

const WORKFLOW_DESCRIPTIONS: Record<WorkflowType, string> = {
  dds_approval: "3-step approval: Analyst → Compliance Officer → Manager",
  evidence_validation: "AI review followed by analyst sign-off",
  supplier_onboarding: "Procurement + compliance sign-off before activation",
  risk_override: "Justification + multi-level approval for risk acceptance",
};

function formatDate(d: Date | null) {
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export default async function WorkflowsPage() {
  const user = await requireUser();

  let instances: Awaited<ReturnType<typeof getWorkflowInstances>> = [];
  let inbox: Awaited<ReturnType<typeof getWorkflowInbox>> = [];
  let loadError = false;

  // Bound the data fetch so a cold/unreachable database fails fast into the
  // graceful fallback below instead of blocking the render past Next's timeout.
  const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
    Promise.race([
      p,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("workflow-fetch-timeout")), ms),
      ),
    ]);

  try {
    [instances, inbox] = await withTimeout(
      Promise.all([
        getWorkflowInstances({ workspaceId: user.workspaceId }),
        getWorkflowInbox({ workspaceId: user.workspaceId, userRole: user.role }),
      ]),
      8000,
    );
  } catch {
    loadError = true;
  }

  const activeInstances = instances.filter((i) => i.status === "active");
  const completedInstances = instances.filter((i) => i.status === "approved" || i.status === "rejected");
  const overdueInstances = activeInstances.filter((i) => i.dueAt && i.dueAt < new Date());
  const myTaskCount = inbox.length;

  return (
    <AppShell active="/workflows">
      <PageHeader
        eyebrow="Compliance Operations"
        title="Workflows"
        copy="Manage multi-step approval workflows for DDS submissions, evidence validation, supplier onboarding and risk overrides."
        action={
          <Link
            href="/workflows/inbox"
            className="inline-flex items-center gap-2 rounded-full bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
          >
            <Inbox className="size-4" />
            My Inbox
            {myTaskCount > 0 && (
              <span className="ml-1 rounded-full bg-white/20 px-1.5 py-0.5 text-xs font-bold">
                {myTaskCount}
              </span>
            )}
          </Link>
        }
      />

      {loadError && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-5 py-4">
          <AlertTriangle className="size-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-semibold text-amber-900">Workflow data temporarily unavailable</p>
            <p className="text-xs text-amber-700 mt-0.5">
              The workflow service could not be reached. This is usually a transient issue.{" "}
              <a href="/workflows" className="underline font-medium">Reload page</a>
            </p>
          </div>
        </div>
      )}

      {/* Metrics */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="Active" value={String(activeInstances.length)} detail="workflows in progress" />
        <MetricCard label="My Tasks" value={String(myTaskCount)} detail="awaiting my action" tone={myTaskCount > 0 ? "dark" : "light"} />
        <MetricCard label="Overdue" value={String(overdueInstances.length)} detail="past SLA" tone={overdueInstances.length > 0 ? "dark" : "light"} />
        <MetricCard label="Completed" value={String(completedInstances.length)} detail="all time" />
      </div>

      <div className="grid gap-8 lg:grid-cols-3">

        {/* Left: all instances */}
        <div className="lg:col-span-2 space-y-6">

          {/* Active workflows */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900">
                Active Workflows
                {activeInstances.length > 0 && (
                  <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-700">
                    {activeInstances.length}
                  </span>
                )}
              </h2>
            </div>

            {activeInstances.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 py-10 text-center">
                <GitBranch className="mb-3 size-7 text-zinc-300" />
                <p className="text-sm font-medium text-zinc-600">No active workflows</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Workflows start automatically when you submit a DDS, upload evidence, or onboard a supplier.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-zinc-100 bg-white shadow-sm">
                <table className="w-full text-sm">
                  <thead className="border-b border-zinc-100 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Type</th>
                      <th className="px-4 py-3 text-left">Entity</th>
                      <th className="px-4 py-3 text-left">Step</th>
                      <th className="px-4 py-3 text-left">Due</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {activeInstances.map((instance) => {
                      const key = instance.templateId.replace("builtin:", "") as WorkflowType;
                      const Icon = WORKFLOW_ICONS[key] ?? GitBranch;
                      const name = BUILT_IN_WORKFLOWS[key]?.name ?? instance.templateId;
                      const due = instance.dueAt;
                      const isOverdue = due ? due < new Date() : false;
                      return (
                        <tr key={instance.id} className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50/50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Icon className="size-4 shrink-0 text-green-700" />
                              <span className="font-medium text-zinc-800">{name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-zinc-500">
                            {instance.entityType} <span className="font-mono text-xs">{instance.entityId.slice(0, 8)}</span>
                          </td>
                          <td className="px-4 py-3 text-zinc-500">
                            Step {(instance.currentStep ?? 0) + 1}
                          </td>
                          <td className="px-4 py-3">
                            <span className={isOverdue ? "font-semibold text-red-600" : "text-zinc-500"}>
                              {formatDate(due)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`rounded border px-2 py-0.5 text-xs font-semibold uppercase ${STATUS_COLOR[instance.status] ?? STATUS_COLOR.active}`}>
                              {instance.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href={`/workflows/${instance.id}`}
                              className="rounded-lg border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Completed workflows */}
          {completedInstances.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-semibold text-zinc-900">
                Recent Completed
              </h2>
              <div className="overflow-hidden rounded-xl border border-zinc-100 bg-white shadow-sm">
                <table className="w-full text-sm">
                  <thead className="border-b border-zinc-100 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Type</th>
                      <th className="px-4 py-3 text-left">Entity</th>
                      <th className="px-4 py-3 text-left">Completed</th>
                      <th className="px-4 py-3 text-left">Outcome</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {completedInstances.slice(0, 10).map((instance) => {
                      const key = instance.templateId.replace("builtin:", "") as WorkflowType;
                      const Icon = WORKFLOW_ICONS[key] ?? GitBranch;
                      const name = BUILT_IN_WORKFLOWS[key]?.name ?? instance.templateId;
                      return (
                        <tr key={instance.id} className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50/50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Icon className="size-4 shrink-0 text-zinc-400" />
                              <span className="font-medium text-zinc-700">{name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-zinc-500">
                            <span className="font-mono text-xs">{instance.entityId.slice(0, 8)}</span>
                          </td>
                          <td className="px-4 py-3 text-zinc-500">{formatDate(instance.completedAt ?? null)}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded border px-2 py-0.5 text-xs font-semibold uppercase ${STATUS_COLOR[instance.status] ?? STATUS_COLOR.active}`}>
                              {instance.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href={`/workflows/${instance.id}`}
                              className="rounded-lg border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        {/* Right: workflow templates */}
        <div>
          <h2 className="mb-4 text-base font-semibold text-zinc-900">Workflow Templates</h2>
          <div className="space-y-3">
            {(Object.keys(BUILT_IN_WORKFLOWS) as WorkflowType[]).map((type) => {
              const Icon = WORKFLOW_ICONS[type] ?? GitBranch;
              const template = BUILT_IN_WORKFLOWS[type];
              return (
                <div
                  key={type}
                  className="rounded-xl border border-zinc-100 bg-white p-4 shadow-sm"
                >
                  <div className="mb-2 flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-green-50">
                      <Icon className="size-5 text-green-700" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">{template.name}</p>
                      <p className="text-xs text-zinc-400">{template.steps.length} steps</p>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-500">{WORKFLOW_DESCRIPTIONS[type]}</p>
                  <div className="mt-3 space-y-1">
                    {template.steps.map((step, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="flex size-4 items-center justify-center rounded-full bg-zinc-100 text-[9px] font-bold text-zinc-500">
                          {i + 1}
                        </span>
                        <span className="text-xs text-zinc-600">{step.name}</span>
                        <span className="ml-auto text-[10px] text-zinc-400">{step.slaHours}h SLA</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4">
            <Link
              href="/workflows/inbox"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 py-3 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
            >
              <Inbox className="size-4" />
              Open Inbox
              {myTaskCount > 0 && (
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">
                  {myTaskCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
