"use client";

import { useMemo, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { siStripe, siRazorpay, siPaypal } from "simple-icons";
import { pricingPlans } from "@/lib/brand";
import { formatCurrency, cn } from "@/lib/utils";

type SimpleIcon = { title: string; path: string };

type BillingProvider = "stripe" | "razorpay" | "paypal";
type Cadence = "monthly" | "annual";

type RazorpayCheckoutOptions = {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  prefill?: { name?: string; email?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler?: (response: {
    razorpay_payment_id: string;
    razorpay_subscription_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: { ondismiss?: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => { open: () => void };
  }
}

const paymentProviders: Array<{
  id: BillingProvider;
  label: string;
  detail: string;
  icon: SimpleIcon;
}> = [
  // Ordered by regional availability: Stripe is unavailable in several markets
  // Terravyr sells into, so it is offered last rather than first.
  { id: "razorpay", label: "Razorpay", detail: "India payments", icon: siRazorpay },
  { id: "paypal", label: "PayPal", detail: "Wallets", icon: siPaypal },
  { id: "stripe", label: "Stripe", detail: "Global cards", icon: siStripe },
];

let razorpayScriptPromise: Promise<void> | null = null;

const ANNUAL_ENV_KEYS: Record<BillingProvider, Record<string, string>> = {
  stripe: { starter: "STRIPE_PRICE_STARTER_ANNUAL", growth: "STRIPE_PRICE_GROWTH_ANNUAL", scale: "STRIPE_PRICE_SCALE_ANNUAL" },
  razorpay: { starter: "RAZORPAY_PLAN_STARTER_ANNUAL", growth: "RAZORPAY_PLAN_GROWTH_ANNUAL", scale: "RAZORPAY_PLAN_SCALE_ANNUAL" },
  paypal: { starter: "PAYPAL_PLAN_STARTER_ANNUAL", growth: "PAYPAL_PLAN_GROWTH_ANNUAL", scale: "PAYPAL_PLAN_SCALE_ANNUAL" },
};

const MONTHLY_ENV_KEYS: Record<BillingProvider, Record<string, string>> = {
  stripe: { starter: "STRIPE_PRICE_STARTER_MONTHLY", growth: "STRIPE_PRICE_GROWTH_MONTHLY", scale: "STRIPE_PRICE_SCALE_MONTHLY" },
  razorpay: { starter: "RAZORPAY_PLAN_STARTER_MONTHLY", growth: "RAZORPAY_PLAN_GROWTH_MONTHLY", scale: "RAZORPAY_PLAN_SCALE_MONTHLY" },
  paypal: { starter: "PAYPAL_PLAN_STARTER_MONTHLY", growth: "PAYPAL_PLAN_GROWTH_MONTHLY", scale: "PAYPAL_PLAN_SCALE_MONTHLY" },
};

function envConfigured(provider: BillingProvider, planId: string, cadence: Cadence) {
  if (typeof window === "undefined") return false;
  const key = cadence === "annual" ? ANNUAL_ENV_KEYS[provider][planId] : MONTHLY_ENV_KEYS[provider][planId];
  // Exposed via a build-time inlined map from the server-rendered page (see billing page).
  return Boolean((window as { __terravyrBillingEnv?: Record<string, boolean> }).__terravyrBillingEnv?.[key]);
}

export function BillingPlans({ billingEnv }: { billingEnv?: Record<string, boolean> }) {
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<BillingProvider>("stripe");
  const [cadence, setCadence] = useState<Cadence>("monthly");
  const [error, setError] = useState("");
  const [warning, setWarning] = useState<string | null>(null);

  if (billingEnv && typeof window !== "undefined") {
    (window as { __terravyrBillingEnv?: Record<string, boolean> }).__terravyrBillingEnv = billingEnv;
  }

  const annualConfigured = useMemo(() => {
    if (!billingEnv) return false;
    return ["starter", "growth", "scale"].every((id) => billingEnv[ANNUAL_ENV_KEYS[selectedProvider][id]] === true);
  }, [billingEnv, selectedProvider]);

  async function checkout(planId: string) {
    if (cadence === "annual" && !envConfigured(selectedProvider, planId, "annual")) {
      setWarning(
        `Annual ${selectedProvider[0]?.toUpperCase()}${selectedProvider.slice(1)} pricing for ${planId} is not yet configured. Use monthly billing or contact billing@terravyr.com.`,
      );
      return;
    }
    setLoadingPlan(`${selectedProvider}:${cadence}:${planId}`);
    setError("");
    setWarning(null);
    const response = await fetch(cadence === "annual" ? "/api/billing/annual-checkout" : "/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId, provider: selectedProvider }),
    });
    const data = await response.json();

    if (!response.ok) {
      setLoadingPlan(null);
      setError(data.error || "Billing checkout is not configured.");
      return;
    }

    if (data.provider === "razorpay" && data.checkout) {
      try {
        await loadRazorpayScript();
        if (!window.Razorpay) throw new Error("Razorpay checkout did not load.");
        const checkout = new window.Razorpay({
          ...data.checkout,
          handler: async (result) => {
            const confirm = await fetch("/api/billing/razorpay/confirm", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(result),
            });
            setLoadingPlan(null);
            if (!confirm.ok) {
              const confirmData = await confirm.json().catch(() => ({}));
              setError(confirmData.error || "Razorpay payment could not be verified.");
              return;
            }
            window.location.href = `/dashboard?checkout=success&provider=razorpay&plan=${planId}&cadence=${cadence}`;
          },
          modal: {
            ondismiss: () => setLoadingPlan(null),
          },
        });
        checkout.open();
      } catch (checkoutError) {
        setLoadingPlan(null);
        setError(checkoutError instanceof Error ? checkoutError.message : "Razorpay checkout failed.");
      }
      return;
    }

    setLoadingPlan(null);
    if (!data.url) {
      setError("Billing provider did not return a checkout URL.");
      return;
    }

    window.location.href = data.url;
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="rounded-sm bg-white p-3 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid gap-3 md:grid-cols-3 md:flex-1">
            {paymentProviders.map((provider) => {
              const active = selectedProvider === provider.id;
              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => setSelectedProvider(provider.id)}
                  className={cn(
                    "flex items-center justify-between gap-4 rounded-sm px-4 py-3 text-left transition-all hover:-translate-y-1",
                    active ? "bg-green-950 text-white" : "bg-zinc-50 text-zinc-950",
                  )}
                  aria-pressed={active}
                >
                  <span>
                    <span className="flex items-center gap-2">
                      <svg
                        role="img"
                        aria-label={`${provider.icon.title} logo`}
                        viewBox="0 0 24 24"
                        className="size-5 shrink-0"
                        fill="currentColor"
                      >
                        <path d={provider.icon.path} />
                      </svg>
                      <span className="text-sm font-bold tracking-tight">{provider.label}</span>
                    </span>
                    <span className="mt-1 block text-xs font-medium opacity-50">{provider.detail}</span>
                  </span>
                  <span className={cn("size-2 rounded-full", active ? "bg-green-200" : "bg-zinc-300")} />
                </button>
              );
            })}
          </div>
          <div
            role="tablist"
            aria-label="Billing cadence"
            className="flex rounded-full border border-zinc-200 bg-white p-1"
          >
            {(["monthly", "annual"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={cadence === option}
                onClick={() => {
                  setCadence(option);
                  setWarning(null);
                }}
                className={cn(
                  "rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider transition-colors",
                  cadence === option ? "bg-green-900 text-white" : "text-zinc-500",
                )}
              >
                {option === "annual" ? "Annual · save 17%" : "Monthly"}
              </button>
            ))}
          </div>
        </div>
      </div>
      {error && (
        <p className="rounded-sm bg-red-50 p-4 text-sm font-medium text-red-700 lg:col-span-3">
          {error}
        </p>
      )}
      {warning && (
        <p className="rounded-sm border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-800 lg:col-span-3">
          {warning}
        </p>
      )}
      {cadence === "annual" && !annualConfigured && (
        <p className="rounded-sm border border-zinc-200 bg-zinc-50 p-4 text-sm font-medium text-zinc-600 lg:col-span-3">
          Annual SKUs are not yet provisioned for {selectedProvider[0]?.toUpperCase()}
          {selectedProvider.slice(1)}. Monthly billing is fully available — annual will activate as soon as the provider SKUs are created.
        </p>
      )}
      {pricingPlans.map((plan) => {
        const annualPrice = plan.annualPrice;
        const monthlyPrice = plan.price;
        const display = cadence === "annual" ? Math.round(annualPrice / 12) : monthlyPrice;
        const isFeatured = plan.featured;
        return (
          <article
            key={plan.id}
            className={cn(
              "rounded-sm p-6 transition-all hover:-translate-y-2",
              isFeatured ? "bg-green-950 text-white" : "bg-white text-zinc-950",
            )}
          >
            <p
              className={cn(
                "text-sm font-medium",
                isFeatured ? "text-green-200/70" : "text-zinc-400",
              )}
            >
              {plan.name}
            </p>
            <div className="mt-8 flex items-end gap-2">
              <span className="space-font text-6xl tracking-tighter">
                {formatCurrency(display)}
              </span>
              <span className="mb-2 text-sm opacity-50">/mo</span>
            </div>
            <p className="mt-2 text-xs font-medium opacity-60">
              {cadence === "annual"
                ? `Billed annually at ${formatCurrency(annualPrice)}`
                : `Billed monthly at ${formatCurrency(monthlyPrice)}`}
            </p>
            <p className="mt-6 min-h-[54px] text-sm font-medium leading-relaxed opacity-70">
              {plan.description}
            </p>
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] opacity-45">
              Best for
            </p>
            <p className="mt-2 min-h-[48px] text-sm font-medium leading-relaxed opacity-70">
              {plan.bestFor}
            </p>
            <p className="mt-6 text-xs font-black uppercase tracking-[0.16em] opacity-40">
              {plan.limits}
            </p>
            <div className="mt-8 grid gap-3">
              {plan.features.map((feature) => (
                <div key={feature} className="flex items-center gap-3 text-sm font-medium">
                  <Check className="size-4 text-green-500" />
                  {feature}
                </div>
              ))}
            </div>
            <div
              className={cn(
                "mt-8 grid grid-cols-2 gap-2 rounded-sm p-3",
                isFeatured ? "bg-white/10" : "bg-zinc-50",
              )}
            >
              {[
                ["Storage", `${plan.usage.storageGb}GB`],
                ["Exports", `${plan.usage.exports}/mo`],
                ["Tokens", `${plan.usage.apiTokens}`],
                ["Webhooks", `${plan.usage.webhooks}`],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] opacity-40">{label}</p>
                  <p className="mt-1 text-sm font-black">{value}</p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => checkout(plan.id)}
              className={cn(
                "mt-10 center-item w-full gap-2 rounded-full px-6 py-3 text-xs font-black uppercase tracking-wider transition-all hover:-translate-y-1",
                isFeatured ? "bg-white text-zinc-950" : "bg-green-900 text-white",
              )}
            >
              {loadingPlan === `${selectedProvider}:${cadence}:${plan.id}` && (
                <Loader2 className="size-4 animate-spin" />
              )}
              {cadence === "annual" ? `Start ${plan.name} annually` : `Start ${plan.name}`}
            </button>
          </article>
        );
      })}
    </div>
  );
}

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Razorpay checkout script failed to load.")));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay checkout script failed to load."));
    document.head.appendChild(script);
  });

  return razorpayScriptPromise;
}
