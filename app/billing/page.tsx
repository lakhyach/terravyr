import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { BillingPlans } from "@/components/saas/BillingPlans";
import { ExportButtons } from "@/components/saas/ExportButtons";
import { PlanManager } from "@/components/saas/PlanManager";
import { RevenueIntelligencePanel } from "@/components/saas/EnterpriseIntelligence";
import { UsageBars } from "@/components/saas/EnterpriseClient";
import { UsageExpansionPanel } from "@/components/saas/UsageExpansionPanel";
import { pricingAddOns } from "@/lib/brand";
import { buildUsageWarnings, projectedOveragePct } from "@/lib/usage-warnings";
import { getEntitlementState } from "@/lib/entitlements";
import { getEnv } from "@/lib/env";
import { requireWorkspaceRole } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Billing and Usage",
  description:
    "Review Terravyr plan status, usage limits, billing providers, AI credits, evidence storage, and expansion options.",
  robots: { index: false, follow: false },
};

const BILLING_ENV_KEYS = [
  "STRIPE_PRICE_STARTER_MONTHLY",
  "STRIPE_PRICE_GROWTH_MONTHLY",
  "STRIPE_PRICE_SCALE_MONTHLY",
  "STRIPE_PRICE_STARTER_ANNUAL",
  "STRIPE_PRICE_GROWTH_ANNUAL",
  "STRIPE_PRICE_SCALE_ANNUAL",
  "RAZORPAY_PLAN_STARTER_MONTHLY",
  "RAZORPAY_PLAN_GROWTH_MONTHLY",
  "RAZORPAY_PLAN_SCALE_MONTHLY",
  "RAZORPAY_PLAN_STARTER_ANNUAL",
  "RAZORPAY_PLAN_GROWTH_ANNUAL",
  "RAZORPAY_PLAN_SCALE_ANNUAL",
  "PAYPAL_PLAN_STARTER_MONTHLY",
  "PAYPAL_PLAN_GROWTH_MONTHLY",
  "PAYPAL_PLAN_SCALE_MONTHLY",
  "PAYPAL_PLAN_STARTER_ANNUAL",
  "PAYPAL_PLAN_GROWTH_ANNUAL",
  "PAYPAL_PLAN_SCALE_ANNUAL",
] as const;

export default async function BillingPage() {
  const user = await requireWorkspaceRole(["admin"]);
  const [data, entitlements] = await Promise.all([
    getWorkspaceData(user.workspaceId),
    getEntitlementState(user.workspaceId),
  ]);

  const billingEnv: Record<string, boolean> = {};
  for (const key of BILLING_ENV_KEYS) {
    billingEnv[key] = Boolean(getEnv(key));
  }

  return (
    <AppShell active="/billing">
      <PageHeader
        eyebrow="Subscriptions"
        title="Adopt small, expand with evidence volume."
        copy="India-first pricing for exporters and processors, with clear upgrade paths into multi-seat compliance operations, API usage, and enterprise governance."
      />
      <div className="mb-6 grid gap-4 grid-cols-3">
        <UsageBars
          label="AI credits"
          used={data.usage.aiCreditsUsed}
          limit={data.usage.aiCreditsLimit}
        />
        <UsageBars
          label="Evidence storage GB"
          used={data.usage.storageUsedGb}
          limit={data.usage.storageLimitGb}
        />
        <UsageBars
          label="API calls"
          used={data.usage.apiCalls}
          limit={data.usage.apiLimit}
        />
      </div>
      <div className="mb-6">
        <RevenueIntelligencePanel analytics={data.analytics} />
      </div>
      <section className="mb-6 rounded-sm bg-white p-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-sm text-zinc-400">Active entitlement layer</p>
            <h2 className="mt-4 text-4xl font-medium leading-none tracking-tighter">
              {entitlements.planName === "Trial" ? "Free Trial" : entitlements.planName} workspace controls
            </h2>
            <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">
                Status: {entitlements.subscriptionStatus === "trialing" ? "Free trial active" : entitlements.subscriptionStatus === "active" ? "Active" : entitlements.subscriptionStatus}. Limits reset from{" "}
              {new Date(entitlements.periodStart).toISOString().slice(0, 10)}.
            </p>
          </div>
          <div className="grid gap-3 text-sm font-medium lg:col-span-8 md:grid-cols-2">
            {[
              ["Suppliers", entitlements.usage.suppliers, entitlements.limits.suppliers],
              ["Plots", entitlements.usage.plots, entitlements.limits.plots],
              ["Documents", entitlements.usage.documents, entitlements.limits.documents],
              ["Members + invites", entitlements.usage.members + entitlements.usage.pendingInvites, entitlements.limits.seats],
              ["Exports this month", entitlements.usage.exportsMonthly, entitlements.limits.exportsMonthly],
              ["Webhooks", entitlements.usage.webhooks, entitlements.limits.webhooks],
            ].map(([label, used, limit]) => (
              <div key={String(label)} className="rounded-sm bg-zinc-50 p-4">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">{label}</p>
                <p className="mt-3 text-2xl font-medium tracking-tighter text-zinc-950">
                  {Number(used).toLocaleString("en")} / {Number(limit).toLocaleString("en")}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="mb-6">
        <UsageExpansionPanel
          initial={{
            planId: entitlements.planId,
            planName: entitlements.planName,
            subscriptionStatus: entitlements.subscriptionStatus,
            warnings: buildUsageWarnings(
              { usage: entitlements.usage as unknown as Record<string, number>, limits: entitlements.limits as unknown as Record<string, number | boolean> },
              entitlements.planId,
            ).filter((warning) => typeof warning.limit === "number") as Array<{
              key: string;
              label: string;
              used: number;
              limit: number;
              ratio: number;
              severity: "warning" | "critical" | "blocked";
              upgradeHint: string;
            }>,
            projectedOveragePct: projectedOveragePct({
              usage: entitlements.usage as unknown as Record<string, number>,
              limits: entitlements.limits as unknown as Record<string, number | boolean>,
            }),
          }}
        />
      </div>
      <div className="mb-6 rounded-sm bg-white p-6">
        <PlanManager
          currentPlan={entitlements.planId === "trial" ? "starter" : entitlements.planId}
          currentCadence="monthly"
          currentStatus={entitlements.subscriptionStatus === "trialing" ? "trial-active" : entitlements.subscriptionStatus}
          cancelAtPeriodEnd={entitlements.cancelAtPeriodEnd}
        />
      </div>
      <section className="mb-6 rounded-sm bg-white p-6">
        <p className="text-sm text-zinc-400">Workspace exports</p>
        <h2 className="mt-2 text-3xl font-medium tracking-tighter">Download workspace data</h2>
        <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
          Real-time exports from this workspace, scoped to your members and audit trail.
        </p>
        <div className="mt-5">
          <ExportButtons />
        </div>
      </section>
      <div id="compare-plans" />
      <BillingPlans billingEnv={billingEnv} />
      <section className="mt-6 rounded-sm bg-white p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-zinc-400">Expansion revenue</p>
            <h2 className="mt-2 text-3xl font-medium tracking-tighter">Add-on services</h2>
            <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
              Custom services delivered by the Terravyr team. Pricing is scoped to your workspace
              volume; contact sales to scope, contract, and provision.
            </p>
          </div>
          <a
            href="mailto:billing@terravyr.com?subject=Terravyr%20add-on%20enquiry"
            className="rounded-full border border-zinc-200 bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-700 transition-all hover:-translate-y-0.5 hover:border-green-900 hover:text-green-900"
          >
            Contact sales
          </a>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-5">
          {pricingAddOns.map((addOn) => (
            <div key={addOn.name} className="rounded-sm bg-zinc-50 p-5">
              <p className="text-lg font-medium tracking-tighter">{addOn.name}</p>
              <p className="mt-5 space-font text-3xl tracking-tighter text-zinc-700">
                {addOn.price}
              </p>
              <p className="mt-3 text-xs font-medium leading-relaxed text-zinc-500">
                {addOn.detail}
              </p>
              <p className="mt-4 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
                Quoted per workspace
              </p>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}