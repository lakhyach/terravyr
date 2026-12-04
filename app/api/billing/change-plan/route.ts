import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { billingAdapter } from "@/lib/billing/registry";
import { BillingProviderError, BillingUnsupportedError } from "@/lib/billing/types";
import { getPrisma } from "@/lib/db";
import { planFromId, isPlanDowngrade, isPlanUpgrade } from "@/lib/billing-plans";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { billingProviderFromValue } from "@/lib/payments";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { publishRealtime } from "@/lib/realtime";

export const runtime = "nodejs";

const planChangeSchema = z.object({
  planId: z.enum(["starter", "growth", "scale"]),
  cadence: z.enum(["monthly", "annual"]).default("monthly"),
  effective: z.enum(["immediate", "period_end"]).default("immediate"),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    const parsed = planChangeSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Plan and cadence are required.", 422);

    const prisma = getPrisma();
    const subscription = await prisma.subscription.findUnique({
      where: { workspaceId: user.workspaceId },
    });

    if (!subscription) {
      return jsonError("No active subscription to change.", 404);
    }

    const provider = billingProviderFromValue(subscription.provider);
    const adapter = billingAdapter(provider);

    const providerSubscriptionId =
      provider === "razorpay"
        ? subscription.razorpaySubscriptionId
        : provider === "paypal"
          ? subscription.paypalSubscriptionId
          : subscription.stripeSubscriptionId;

    if (!providerSubscriptionId) {
      return jsonError(`Subscription is missing its ${provider} reference.`, 409);
    }

    if (!adapter.capabilities.changePlan) {
      return jsonError(
        `${provider} cannot change a plan in place. Cancel the current subscription and start a new one on the target plan.`,
        409,
      );
    }

    const newPlan = planFromId(parsed.data.planId);
    const newCadence = parsed.data.cadence;

    const isUpgrade = isPlanUpgrade(subscription.plan, newPlan) || newCadence === "annual";
    const isDowngrade = isPlanDowngrade(subscription.plan, newPlan);

    if (parsed.data.effective === "period_end" && isDowngrade) {
      const pendingChange = { planId: newPlan, cadence: newCadence, scheduledAt: subscription.currentPeriodEnd?.toISOString() ?? null };
      await prisma.subscription.update({
        where: { workspaceId: user.workspaceId },
        data: {
          // pendingChange is a JSON column - cast through unknown to satisfy Prisma
          pendingChange: pendingChange as unknown as object,
          scheduledDowngradeAt: subscription.currentPeriodEnd,
        },
      });
      await prisma.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "subscription.downgrade_scheduled",
          entity: "subscription",
          metadata: { from: subscription.plan, to: newPlan, cadence: newCadence, provider, effectiveAt: subscription.currentPeriodEnd?.toISOString() ?? null },
        },
      });
      return NextResponse.json({
        status: "scheduled",
        message: `Downgrade to ${newPlan} scheduled for ${subscription.currentPeriodEnd?.toISOString().slice(0, 10)}.`,
        scheduledFor: subscription.currentPeriodEnd,
      });
    }

    if (!adapter.isConfigured(newPlan, newCadence)) {
      return jsonError(`${provider} ${newCadence} pricing for ${newPlan} is not configured.`, 412);
    }

    const snapshot = await adapter.changePlan({
      providerSubscriptionId,
      toPlan: newPlan,
      cadence: newCadence,
      prorate: isUpgrade && adapter.capabilities.proration,
    });

    await prisma.subscription.update({
      where: { workspaceId: user.workspaceId },
      data: {
        plan: newPlan,
        cadence: newCadence,
        status: snapshot.status,
        currentPeriodEnd: snapshot.currentPeriodEnd,
        pendingChange: { set: null } as unknown as object,
        scheduledDowngradeAt: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: isUpgrade ? "subscription.upgraded" : "subscription.downgraded",
        entity: "subscription",
        metadata: {
          from: subscription.plan,
          to: newPlan,
          cadence: newCadence,
          provider,
        },
      },
    });

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "subscription.changed",
      payload: { plan: newPlan, cadence: newCadence, status: snapshot.status },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({
      status: "active",
      plan: newPlan,
      cadence: newCadence,
      provider,
      subscriptionStatus: snapshot.status,
      currentPeriodEnd: snapshot.currentPeriodEnd?.toISOString() ?? null,
    });
  } catch (error) {
    if (error instanceof BillingUnsupportedError || error instanceof BillingProviderError) {
      return jsonError(error.message, error.statusCode);
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Plan change failed." }, { status: 500 });
  }
}
