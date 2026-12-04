import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { billingAdapter } from "@/lib/billing/registry";
import { BillingProviderError, BillingUnsupportedError } from "@/lib/billing/types";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { billingProviderFromValue } from "@/lib/payments";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export const runtime = "nodejs";

const cancelSchema = z.object({
  /** Default to period-end so a customer never loses paid-for access by accident. */
  effective: z.enum(["immediate", "period_end"]).default("period_end"),
  reason: z.string().trim().max(500).optional(),
});

/** Provider-side subscription id for whichever processor owns this workspace. */
function providerSubscriptionId(subscription: {
  provider: string;
  stripeSubscriptionId: string | null;
  razorpaySubscriptionId: string | null;
  paypalSubscriptionId: string | null;
}) {
  switch (billingProviderFromValue(subscription.provider)) {
    case "razorpay":
      return subscription.razorpaySubscriptionId;
    case "paypal":
      return subscription.paypalSubscriptionId;
    default:
      return subscription.stripeSubscriptionId;
  }
}

/**
 * Cancel the workspace subscription.
 *
 * Self-service cancellation is a consumer-protection requirement and was
 * previously missing entirely: no route in the application could cancel a
 * subscription with any provider.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    await enforceRateLimit(`billing:cancel:${user.id}`, 5, 60);

    const parsed = cancelSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return jsonError("Invalid cancellation request.", 422, parsed.error.flatten());

    const prisma = getPrisma();
    const subscription = await prisma.subscription.findUnique({
      where: { workspaceId: user.workspaceId },
    });

    if (!subscription) return jsonError("No active subscription to cancel.", 404);

    const provider = billingProviderFromValue(subscription.provider);
    const subscriptionId = providerSubscriptionId(subscription);
    if (!subscriptionId) {
      return jsonError(`Subscription is missing its ${provider} reference.`, 409);
    }

    const adapter = billingAdapter(provider);
    if (!adapter.capabilities.cancel) {
      return jsonError(`${provider} cancellations must be handled by support.`, 409);
    }

    const atPeriodEnd = parsed.data.effective === "period_end";
    const snapshot = await adapter.cancel({
      providerSubscriptionId: subscriptionId,
      atPeriodEnd,
      reason: parsed.data.reason,
    });

    await prisma.subscription.update({
      where: { workspaceId: user.workspaceId },
      data: {
        status: snapshot.status,
        currentPeriodEnd: snapshot.currentPeriodEnd,
        cancelAtPeriodEnd: atPeriodEnd,
        scheduledDowngradeAt: atPeriodEnd ? snapshot.currentPeriodEnd : null,
        pendingChange: { set: null } as unknown as object,
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: atPeriodEnd ? "subscription.cancel_scheduled" : "subscription.cancelled",
        entity: "subscription",
        metadata: {
          provider,
          plan: subscription.plan,
          effective: parsed.data.effective,
          reason: parsed.data.reason ?? null,
          effectiveAt: snapshot.currentPeriodEnd?.toISOString() ?? null,
        },
      },
    });

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "subscription.changed",
      payload: { status: snapshot.status, cancelAtPeriodEnd: atPeriodEnd },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({
      status: snapshot.status,
      provider,
      cancelAtPeriodEnd: atPeriodEnd,
      accessUntil: snapshot.currentPeriodEnd?.toISOString() ?? null,
      message: atPeriodEnd
        ? "Subscription will end at the close of the current billing period. Access continues until then."
        : "Subscription cancelled immediately.",
    });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return jsonError("Too many cancellation attempts. Try again shortly.", 429);
    }
    if (error instanceof BillingUnsupportedError || error instanceof BillingProviderError) {
      return jsonError(error.message, error.statusCode);
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Subscription cancellation failed.", 500);
  }
}
