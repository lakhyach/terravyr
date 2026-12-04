import { NextResponse } from "next/server";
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

/**
 * Resume a subscription that was scheduled to cancel at period end.
 *
 * This is the recovery path for accidental cancellations and is a meaningful
 * retention lever: without it, a customer who cancels must re-subscribe from
 * scratch.
 */
export async function POST() {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    await enforceRateLimit(`billing:resume:${user.id}`, 5, 60);

    const prisma = getPrisma();
    const subscription = await prisma.subscription.findUnique({
      where: { workspaceId: user.workspaceId },
    });

    if (!subscription) return jsonError("No subscription to resume.", 404);

    const provider = billingProviderFromValue(subscription.provider);
    const adapter = billingAdapter(provider);

    if (!adapter.capabilities.resume) {
      return jsonError(
        `${provider} cannot resume a cancelled subscription. Start a new subscription instead.`,
        409,
      );
    }

    const subscriptionId =
      provider === "razorpay"
        ? subscription.razorpaySubscriptionId
        : provider === "paypal"
          ? subscription.paypalSubscriptionId
          : subscription.stripeSubscriptionId;
    if (!subscriptionId) {
      return jsonError(`Subscription is missing its ${provider} reference.`, 409);
    }

    const snapshot = await adapter.resume(subscriptionId);

    await prisma.subscription.update({
      where: { workspaceId: user.workspaceId },
      data: {
        status: snapshot.status,
        currentPeriodEnd: snapshot.currentPeriodEnd,
        cancelAtPeriodEnd: false,
        scheduledDowngradeAt: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "subscription.resumed",
        entity: "subscription",
        metadata: { provider, plan: subscription.plan },
      },
    });

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "subscription.changed",
      payload: { status: snapshot.status, cancelAtPeriodEnd: false },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({
      status: snapshot.status,
      provider,
      renewsOn: snapshot.currentPeriodEnd?.toISOString() ?? null,
      message: "Subscription resumed. Billing will continue as normal.",
    });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return jsonError("Too many resume attempts. Try again shortly.", 429);
    }
    if (error instanceof BillingUnsupportedError || error instanceof BillingProviderError) {
      return jsonError(error.message, error.statusCode);
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Subscription resume failed.", 500);
  }
}
