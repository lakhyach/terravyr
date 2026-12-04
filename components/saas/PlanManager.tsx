"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CalendarClock, Check, Loader2, XCircle } from "lucide-react";
import { planTierDetails, isPlanUpgrade, isPlanDowngrade } from "@/lib/billing-plans";
import { cn } from "@/lib/utils";

type Plan = "starter" | "growth" | "scale";

const PLAN_ORDER: Plan[] = ["starter", "growth", "scale"];

type Props = {
  currentPlan: string;
  currentCadence: "monthly" | "annual";
  currentStatus: string;
  /** Set when the subscription is scheduled to cancel at period end. */
  cancelAtPeriodEnd?: boolean;
};

export function PlanManager({ currentPlan, currentCadence, currentStatus, cancelAtPeriodEnd }: Props) {
  const [cadence, setCadence] = useState<"monthly" | "annual">(currentCadence);
  const [pendingPlan, setPendingPlan] = useState<Plan | null>(null);
  const [confirmPlan, setConfirmPlan] = useState<Plan | null>(null);
  const [effective, setEffective] = useState<"immediate" | "period_end">("immediate");
  const [result, setResult] = useState<{ status: string; message: string } | null>(null);
  const [annualCheckout, setAnnualCheckout] = useState<{ url?: string; message?: string } | null>(null);
  const [cancellation, setCancellation] = useState<{ status: "idle" | "confirming"; message?: string }>({ status: "idle" });
  const [cancelBusy, setCancelBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isActive =
    currentStatus === "active" ||
    currentStatus === "trialing" ||
    currentStatus === "trial-active" ||
    currentStatus === "past_due";

  async function changePlan(planId: Plan) {
    if (planId === currentPlan && cadence === currentCadence) return;
    setPendingPlan(planId);
    setLoading(true);
    setError(null);
    setResult(null);
    setAnnualCheckout(null);
    if (cadence === "annual" && currentCadence !== "annual") {
      const response = await fetch("/api/billing/annual-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Let the backend pick the configured provider (Razorpay/PayPal/Stripe)
        // rather than assuming Stripe, which is unavailable in some regions.
        body: JSON.stringify({ planId }),
      });
      const data = await response.json();
      setLoading(false);
      if (!response.ok) {
        setError(data.error || "Annual checkout failed.");
        return;
      }
      if (data.url) {
        setAnnualCheckout({ url: data.url });
        return;
      }
      setAnnualCheckout({ message: data.message || "Annual plan prepared." });
      return;
    }
    const response = await fetch("/api/billing/change-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId, cadence, effective }),
    });
    const data = await response.json();
    setLoading(false);
    if (!response.ok) {
      setError(data.error || "Plan change failed.");
      return;
    }
    setResult({ status: data.status, message: data.message || "Plan updated." });
    if (data.status === "active" && effective === "immediate") {
      setTimeout(() => location.reload(), 1500);
    }
  }

  async function cancelSubscription(atPeriodEnd: boolean) {
    setCancelBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ atPeriodEnd }),
      });
      const data = await response.json();
      if (!response.ok) {
        setCancellation({ status: "idle", message: data.error || "Cancellation failed." });
        return;
      }
      setCancellation({ status: "idle", message: data.message || "Subscription updated." });
      setTimeout(() => location.reload(), 1200);
    } catch {
      setCancellation({ status: "idle", message: "Cancellation request failed. Try again." });
    } finally {
      setCancelBusy(false);
    }
  }

  async function resumeSubscription() {
    setCancelBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json();
      if (!response.ok) {
        setCancellation({ status: "idle", message: data.error || "Resume failed." });
        return;
      }
      setCancellation({ status: "idle", message: data.message || "Subscription resumed." });
      setTimeout(() => location.reload(), 1200);
    } catch {
      setCancellation({ status: "idle", message: "Resume request failed. Try again." });
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">Plan manager</p>
          <h2 className="mt-2 text-3xl font-medium tracking-tighter">In-app plan changes</h2>
          <p className="mt-2 text-sm font-medium text-zinc-500">
            Current plan: {planTierDetails(currentPlan).name} ({currentCadence}). {currentStatus === "trialing" || currentStatus === "trial-active" ? "Free trial active." : currentStatus === "active" ? "Subscription active." : currentStatus === "past_due" ? "Payment due." : `Status: ${currentStatus}.`}
          </p>
        </div>
        <div className="flex rounded-full border border-zinc-200 bg-white p-1">
          {(["monthly", "annual"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setCadence(option)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider",
                cadence === option ? "bg-green-900 text-white" : "text-zinc-500",
              )}
            >
              {option === "annual" ? "Annual · save 17%" : "Monthly"}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {PLAN_ORDER.map((planId) => {
          const tier = planTierDetails(planId);
          const isUpgrade = isPlanUpgrade(currentPlan, planId);
          const isDowngrade = isPlanDowngrade(currentPlan, planId);
          const isCurrent = currentPlan === planId && currentCadence === cadence;
          return (
            <motion.div
              key={planId}
              layout
              className={cn(
                "rounded-sm border p-5",
                isCurrent ? "border-green-900 bg-green-950 text-white" : "border-zinc-200 bg-white",
              )}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-black uppercase tracking-wider opacity-50">{tier.name}</p>
                {isCurrent ? (
                  <span className="text-[10px] font-black uppercase tracking-wider text-green-200">Current</span>
                ) : isUpgrade ? (
                  <ArrowUpRight className="size-4 text-green-700" />
                ) : isDowngrade ? (
                  <ArrowDownRight className="size-4 text-amber-700" />
                ) : null}
              </div>
              <div className="mt-6 space-font text-4xl tracking-tighter">
                ${cadence === "annual" ? Math.round(tier.annualPrice / 12) : tier.monthlyPrice}
                <span className="ml-1 text-xs opacity-50">/mo</span>
              </div>
              <p className="mt-1 text-xs font-medium opacity-60">
                {cadence === "annual" ? `Billed annually at $${tier.annualPrice.toLocaleString("en")}` : `Billed monthly at $${tier.monthlyPrice.toLocaleString("en")}`}
              </p>
              <p className="mt-4 text-xs font-medium leading-relaxed opacity-70">{tier.description}</p>
              {isDowngrade && (
                <label className="mt-4 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider opacity-70">
                  <input
                    type="checkbox"
                    checked={effective === "period_end"}
                    onChange={(event) => setEffective(event.target.checked ? "period_end" : "immediate")}
                  />
                  <CalendarClock className="size-3" /> Schedule at period end
                </label>
              )}
              <button
                type="button"
                onClick={() => setConfirmPlan(planId)}
                disabled={isCurrent || (loading && pendingPlan === planId)}
                className={cn(
                  "mt-5 w-full rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider transition-all hover:-translate-y-0.5",
                  isCurrent
                    ? "cursor-not-allowed bg-white/10 text-white/40"
                    : isCurrent
                      ? "bg-white text-zinc-950"
                      : "bg-green-900 text-white",
                )}
              >
                {loading && pendingPlan === planId ? (
                  <span className="center-item gap-2">
                    <Loader2 className="size-3 animate-spin" /> Updating
                  </span>
                ) : isCurrent ? (
                  <span className="center-item gap-2">
                    <Check className="size-3" /> Active
                  </span>
                ) : isUpgrade ? (
                  `Upgrade to ${tier.name}`
                ) : (
                  `Downgrade to ${tier.name}`
                )}
              </button>
            </motion.div>
          );
        })}
      </div>
      {confirmPlan && (
        <div role="alertdialog" aria-label="Confirm plan change" className="rounded-sm border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-medium text-amber-900">
            Change to {planTierDetails(confirmPlan).name} ({cadence})?
          </p>
          <p className="mt-1 text-amber-800">
            {isPlanDowngrade(currentPlan, confirmPlan) && effective === "period_end"
              ? "This downgrade is scheduled to take effect at the end of your current billing period."
              : cadence === "annual" && currentCadence !== "annual"
                ? "This starts an annual checkout for the new plan."
                : "This updates your subscription and billing immediately."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { const plan = confirmPlan; setConfirmPlan(null); changePlan(plan); }}
              className="rounded-full bg-green-900 px-5 py-2 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-0.5"
            >
              Confirm change
            </button>
            <button
              type="button"
              onClick={() => setConfirmPlan(null)}
              className="rounded-full border border-zinc-300 bg-white px-5 py-2 text-xs font-black uppercase tracking-wider text-zinc-700 transition-all hover:-translate-y-0.5"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {annualCheckout?.url && (
        <div className="rounded-sm border border-green-300 bg-green-50 p-4 text-sm text-green-900">
          <p className="font-medium">Annual checkout ready.</p>
          <p className="mt-1">
            <a className="font-bold underline" href={annualCheckout.url}>
              Continue to annual billing →
            </a>
          </p>
        </div>
      )}
      {annualCheckout?.message && !annualCheckout.url && (
        <p className="rounded-sm border border-zinc-200 bg-white p-4 text-sm font-medium text-zinc-600">
          {annualCheckout.message}
        </p>
      )}
      {result && (
        <p className="rounded-sm border border-green-300 bg-green-50 p-4 text-sm font-medium text-green-900">
          {result.message}
        </p>
      )}
      {error && <p className="rounded-sm border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">{error}</p>}
      {cancellation.message && !error ? (
        <p className="rounded-sm border border-green-300 bg-green-50 p-4 text-sm font-medium text-green-900">{cancellation.message}</p>
      ) : null}
      {isActive && !cancelAtPeriodEnd && (
        <div className="rounded-sm border border-zinc-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-zinc-700">Cancel subscription</p>
              <p className="mt-1 text-xs font-medium text-zinc-500">
                You can keep using paid features until the end of the billing period, or stop immediately.
              </p>
            </div>
            {cancellation.status === "confirming" ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={cancelBusy}
                  onClick={() => cancelSubscription(true)}
                  className="rounded-full bg-amber-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-0.5 disabled:opacity-60"
                >
                  Cancel at period end
                </button>
                <button
                  type="button"
                  disabled={cancelBusy}
                  onClick={() => cancelSubscription(false)}
                  className="rounded-full bg-red-700 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-0.5 disabled:opacity-60"
                >
                  Cancel immediately
                </button>
                <button
                  type="button"
                  disabled={cancelBusy}
                  onClick={() => setCancellation({ status: "idle" })}
                  className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-700 transition-all hover:-translate-y-0.5"
                >
                  Keep subscription
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={cancelBusy}
                onClick={() => setCancellation({ status: "confirming" })}
                className="flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-700 transition-all hover:-translate-y-0.5 disabled:opacity-60"
              >
                <XCircle className="size-3" /> Cancel
              </button>
            )}
          </div>
        </div>
      )}
      {isActive && cancelAtPeriodEnd && (
        <div className="rounded-sm border border-amber-300 bg-amber-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-600" />
              <p className="text-sm font-medium text-amber-900">Your subscription is set to cancel at the end of the billing period.</p>
            </div>
            <button
              type="button"
              disabled={cancelBusy}
              onClick={resumeSubscription}
              className="rounded-full bg-green-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-0.5 disabled:opacity-60"
            >
              Resume subscription
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
