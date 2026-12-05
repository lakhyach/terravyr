import type { Metadata } from "next";
import Link from "next/link";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { AIOperationsRibbon, EnterpriseTimeline } from "@/components/saas/CinematicDataViz";
import { SsoConfigPanel } from "@/components/saas/SsoConfigPanel";
import { SupplierCompletionDashboard } from "@/components/saas/SupplierCompletionDashboard";
import { BuyerCollaborationWorkspace } from "@/components/saas/BuyerCollaborationWorkspace";
import { ComplianceCommandCenter } from "@/components/saas/ComplianceCommandCenter";
import { requireWorkspaceRole } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { getPrisma } from "@/lib/db";
import { getBuyerCollaboration, getComplianceCommandCenter, getSupplierCompletion } from "@/lib/operations-dashboards";
import { getOperationalPulse } from "@/lib/operational-pulse";
import { OperationalPulse } from "@/components/saas/OperationalPulse";
import { humanizeAction } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Admin Console",
  description:
    "Monitor workspace health, AI operations, billing events, activity records, incidents, and operational controls.",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const user = await requireWorkspaceRole(["admin"]);
  const [data, sso, supplierCompletion, buyerCollaboration, compliance, operationalPulse] =
    await Promise.all([
      getWorkspaceData(user.workspaceId),
      getPrisma().ssoConfig.findUnique({ where: { workspaceId: user.workspaceId } }),
      getSupplierCompletion(user.workspaceId),
      getBuyerCollaboration(user.workspaceId),
      getComplianceCommandCenter(user.workspaceId),
      getOperationalPulse(user.workspaceId),
    ]);

  return (
    <AppShell active="/admin">
      <PageHeader
        eyebrow="Admin panel"
        title="Operational control for the evidence network."
        copy="Monitor audit logs, AI queues, billing events, API status, and enterprise workspace controls."
      />
      <div className="mb-6">
        <AIOperationsRibbon jobs={data.aiJobs} usage={data.usage} />
      </div>
      <div className="mb-6">
        <OperationalPulse initial={operationalPulse} />
      </div>
      <div className="mb-6">
        <ComplianceCommandCenter totals={compliance.totals} deadlines={compliance.deadlines} />
      </div>
      <div className="mb-6">
        <SupplierCompletionDashboard rows={supplierCompletion.rows} totals={supplierCompletion.totals} />
      </div>
      <div className="mb-6">
        <BuyerCollaborationWorkspace rows={buyerCollaboration.rows} totals={buyerCollaboration.totals} />
      </div>
      <div className="mb-6">
        <SsoConfigPanel
          initial={{
            enabled: sso?.enabled ?? false,
            provider: (sso?.provider as "saml" | "oidc") ?? "saml",
            metadataUrl: sso?.metadataUrl ?? "",
            entityId: sso?.entityId ?? "",
            ssoUrl: sso?.ssoUrl ?? "",
            certificate: sso?.certificate ?? "",
            domains: sso?.domains ?? [],
          }}
        />
      </div>
      <div className="mb-6">
        <EnterpriseTimeline activity={data.activity} reports={data.reports} />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-sm bg-green-950 p-6 text-white lg:col-span-4">
          <p className="text-sm text-green-100/60">Queue health</p>
          <div className="mt-10 space-font text-7xl tracking-tighter">{data.metrics.queueCompletionPct}%</div>
          <p className="mt-5 text-sm font-medium leading-relaxed text-green-50/70">
            AI extraction jobs completed out of all persisted workspace AI jobs.
          </p>
        </section>
        <section className="rounded-sm bg-white p-6 lg:col-span-8">
          <p className="text-sm text-zinc-400">System activity</p>
          <div className="mt-6 grid gap-3">
            {data.activity.slice(0, 12).map((event, index) => (
              <div
                key={`${event.action}-${event.time}-${index}`}
                className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12"
              >
                <span className="text-zinc-300 md:col-span-2">{String(index + 1).padStart(2, "0")}</span>
                <span className="md:col-span-7">{humanizeAction(event.action)}</span>
                <span className="text-right text-zinc-400 md:col-span-3">
                  {new Date(event.time).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })}
                </span>
              </div>
            ))}
            {!data.activity.length && (
              <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
                Admin activity appears after workspace actions are persisted.
              </p>
            )}
          </div>
        </section>
        <section className="rounded-sm bg-white p-6 lg:col-span-12">
          <p className="text-sm text-zinc-400">Enterprise controls</p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              ["SSO policy", "/account/security"],
              ["Data residency", "/workspace"],
              ["API rate limits", "/developers"],
            ].map(([control, href]) => (
              <Link
                key={control}
                href={href}
                className="enterprise-control-link rounded-sm border border-zinc-100 bg-zinc-50 p-6 text-left text-2xl font-medium tracking-tighter transition-all hover:-translate-y-1 hover:bg-green-900 hover:text-white"
              >
                {control}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
