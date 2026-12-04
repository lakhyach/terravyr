import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { sendBillingStatusEmail } from "@/lib/billing-email";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { paymentEventId, verifyPayPalWebhookSignature } from "@/lib/payments";

export const runtime = "nodejs";

type PayPalWebhookPayload = {
  id?: string;
  event_type?: string;
  resource?: {
    id?: string;
    status?: string;
    custom_id?: string;
    billing_agreement_id?: string;
    billing_info?: {
      next_billing_time?: string;
    };
  };
};

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as PayPalWebhookPayload;
    const verified = await verifyPayPalWebhookSignature({
      headers: request.headers,
      payload,
    });

    if (!verified) return NextResponse.json({ error: "Invalid PayPal signature." }, { status: 400 });

    const eventType = payload.event_type || "paypal.event";
    const eventId = payload.id || `${eventType}:${payload.resource?.id || Date.now()}`;
    const prisma = getPrisma();
    const id = paymentEventId("paypal", eventId);
    const alreadyProcessed = await prisma.paymentEvent.findUnique({ where: { id } });

    if (alreadyProcessed?.processed) {
      return NextResponse.json({ received: true, deduped: true });
    }

    await prisma.paymentEvent.upsert({
      where: { id },
      create: {
        id,
        provider: "paypal",
        type: eventType,
        payload,
      },
      update: {},
    });

    const resource = payload.resource;
    const [customWorkspaceId, customPlan] = (resource?.custom_id || "").split(":");
    const existing = resource?.id
      ? await prisma.subscription.findFirst({
          where: { paypalSubscriptionId: resource.id },
        })
      : null;
    const workspaceId = customWorkspaceId || existing?.workspaceId;
    const plan = customPlan || existing?.plan || "growth";

    if (workspaceId && resource?.id) {
      const currentPeriodEnd = resource.billing_info?.next_billing_time
        ? new Date(resource.billing_info.next_billing_time)
        : existing?.currentPeriodEnd || null;

      await prisma.subscription.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          provider: "paypal",
          plan,
          status: resource.status || eventType,
          paypalSubscriptionId: resource.id,
          currentPeriodEnd,
        },
        update: {
          provider: "paypal",
          plan,
          status: resource.status || eventType,
          paypalSubscriptionId: resource.id,
          currentPeriodEnd,
        },
      });

      await prisma.auditLog.create({
        data: {
          workspaceId,
          action: `paypal.${eventType}`,
          entity: "subscription",
          metadata: {
            subscriptionId: resource.id,
            status: resource.status,
            billingAgreementId: resource.billing_agreement_id,
          },
        },
      });
      await sendBillingStatusEmail({
        workspaceId,
        provider: "paypal",
        plan,
        status: resource.status || eventType,
        eventType,
      });
    }

    await prisma.paymentEvent.update({
      where: { id },
      data: { processed: true },
    });

    return NextResponse.json({ received: true, type: eventType });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "PayPal webhook processing failed." }, { status: 400 });
  }
}
