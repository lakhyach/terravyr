import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { billingAdapter, defaultBillingProvider } from "@/lib/billing/registry";
import { BillingProviderError, BillingUnsupportedError } from "@/lib/billing/types";
import { getPrisma } from "@/lib/db";
import { InfrastructureError, requireAppUrl } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { billingPlan, billingProviderFromValue } from "@/lib/payments";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export const runtime = "nodejs";

const checkoutSchema = z.object({
  planId: z.enum(["starter", "growth", "scale"]).default("growth"),
  cadence: z.enum(["monthly", "annual"]).default("monthly"),
  // Provider is optional: the server picks a configured default rather than
  // assuming Stripe, which is unavailable in several regions Terravyr sells to.
  provider: z.enum(["stripe", "razorpay", "paypal"]).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    await enforceRateLimit(`billing:checkout:${user.id}`, 5, 60);

    const parsed = checkoutSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return jsonError("A valid plan and cadence are required.", 422, parsed.error.flatten());

    const { planId, cadence } = parsed.data;
    const provider = parsed.data.provider
      ? billingProviderFromValue(parsed.data.provider)
      : defaultBillingProvider(planId, cadence);

    const adapter = billingAdapter(provider);
    if (!adapter.isConfigured(planId, cadence)) {
      return jsonError(
        `${provider} ${cadence} billing for the ${planId} plan is not configured yet.`,
        412,
      );
    }

    const appUrl = requireAppUrl();
    const prisma = getPrisma();
    const workspace = await prisma.workspace.findUnique({
      where: { id: user.workspaceId },
      include: { subscription: true },
    });

    if (!workspace) return jsonError("Workspace not found.", 404);

    const plan = billingPlan(planId);
    const result = await adapter.createCheckout({
      planId: plan.id,
      cadence,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      userEmail: user.email,
      userName: user.name,
      appUrl,
      customerId: workspace.stripeCustomerId,
    });

    // Persist the pending subscription so the confirm step and the provider
    // webhooks have a record to reconcile against. Stripe creates its
    // subscription only after payment, so there is nothing to store yet.
    if (result.providerSubscriptionId) {
      const providerIdField =
        provider === "razorpay"
          ? { razorpaySubscriptionId: result.providerSubscriptionId }
          : { paypalSubscriptionId: result.providerSubscriptionId };

      await prisma.subscription.upsert({
        where: { workspaceId: workspace.id },
        create: {
          workspaceId: workspace.id,
          provider,
          plan: plan.id,
          cadence,
          status: "pending",
          ...providerIdField,
        },
        update: {
          provider,
          plan: plan.id,
          cadence,
          status: "pending",
          ...providerIdField,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        workspaceId: workspace.id,
        userId: user.id,
        action: `${provider}.checkout.created`,
        entity: "subscription",
        metadata: {
          target: plan.id,
          provider,
          cadence,
          subscriptionId: result.providerSubscriptionId,
        },
      },
    });

    if (result.kind === "redirect") {
      return NextResponse.json({ provider, cadence, url: result.url });
    }

    return NextResponse.json({ provider, cadence, checkout: result.options });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return jsonError("Too many checkout attempts. Try again shortly.", 429);
    }
    if (error instanceof BillingUnsupportedError) {
      return jsonError(error.message, error.statusCode);
    }
    if (error instanceof BillingProviderError) {
      return jsonError(error.message, error.statusCode);
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Billing checkout failed.", 500);
  }
}
