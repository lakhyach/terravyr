import { NextResponse } from "next/server";
import { billingAdapter } from "@/lib/billing/registry";
import { BillingProviderError, BillingUnsupportedError } from "@/lib/billing/types";
import { getPrisma } from "@/lib/db";
import { InfrastructureError, requireAppUrl } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { billingProviderFromValue } from "@/lib/payments";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export const runtime = "nodejs";

/**
 * Open the provider's hosted billing portal.
 *
 * Only Stripe offers one. For Razorpay and PayPal this returns an actionable
 * 409 pointing at the in-app billing screens rather than a generic failure,
 * because those customers manage plans through Terravyr's own endpoints.
 */
export async function POST() {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    await enforceRateLimit(`billing:portal:${user.id}`, 5, 60);

    const prisma = getPrisma();
    const workspace = await prisma.workspace.findUnique({
      where: { id: user.workspaceId },
      select: { id: true, stripeCustomerId: true, subscription: { select: { provider: true } } },
    });

    if (!workspace) return jsonError("Workspace not found.", 404);

    const provider = billingProviderFromValue(workspace.subscription?.provider);
    const adapter = billingAdapter(provider);

    if (!adapter.capabilities.hostedPortal) {
      return jsonError(
        `${provider} has no hosted billing portal. Manage this subscription from the Terravyr billing page.`,
        409,
      );
    }

    if (!workspace.stripeCustomerId) {
      return jsonError("This workspace does not have a billing customer record yet.", 409);
    }

    const appUrl = requireAppUrl();
    const url = await adapter.portalUrl(workspace.stripeCustomerId, `${appUrl}/billing?portal=returned`);

    await prisma.auditLog.create({
      data: {
        workspaceId: workspace.id,
        userId: user.id,
        action: `${provider}.portal.created`,
        entity: "subscription",
        metadata: { provider },
      },
    });

    return NextResponse.json({ url, provider });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return jsonError("Too many portal requests. Try again shortly.", 429);
    }
    if (error instanceof BillingUnsupportedError || error instanceof BillingProviderError) {
      return jsonError(error.message, error.statusCode);
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Billing portal creation failed.", 502);
  }
}
