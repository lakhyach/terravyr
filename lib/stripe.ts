import Stripe from "stripe";
import { requireEnv } from "@/lib/env";
import { pricingPlans } from "./brand";

let stripeClient: Stripe | undefined;

export function getStripe() {
  if (stripeClient) return stripeClient;
  const { STRIPE_SECRET_KEY } = requireEnv(["STRIPE_SECRET_KEY"], "Stripe billing");
  stripeClient = new Stripe(STRIPE_SECRET_KEY, {
    apiVersion: "2026-04-22.dahlia",
    typescript: true,
  });

  return stripeClient;
}

export function planFromId(planId: string) {
  return pricingPlans.find((plan) => plan.id === planId) ?? pricingPlans[1];
}

export function planPriceCents(planId: string) {
  return planFromId(planId).price * 100;
}

export function stripePriceIdForPlan(planId: string) {
  const normalized = planFromId(planId).id.toUpperCase();
  const key = `STRIPE_PRICE_${normalized}_MONTHLY`;
  return requireEnv([key], `Stripe ${planId} plan price`)[key];
}
