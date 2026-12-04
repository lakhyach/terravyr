import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { sendBillingStatusEmail } from "@/lib/billing-email";
import { InfrastructureError, requireEnv } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { paymentEventId, verifyRazorpayWebhookSignature } from "@/lib/payments";

export const runtime = "nodejs";

type RazorpayWebhookPayload = {
  event?: string;
  created_at?: number;
  payload?: {
    subscription?: {
      entity?: {
        id?: string;
        status?: string;
        current_end?: number | null;
        end_at?: number | null;
        notes?: Record<string, string>;
      };
    };
    payment?: {
      entity?: {
        id?: string;
        status?: string;
      };
    };
  };
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const signature = request.headers.get("x-razorpay-signature");
    const eventHeaderId = request.headers.get("x-razorpay-event-id");
    const { RAZORPAY_WEBHOOK_SECRET } = requireEnv(["RAZORPAY_WEBHOOK_SECRET"], "Razorpay webhook verification");

    if (!signature) return NextResponse.json({ error: "Missing Razorpay signature." }, { status: 400 });
    if (!verifyRazorpayWebhookSignature(body, signature, RAZORPAY_WEBHOOK_SECRET)) {
      return NextResponse.json({ error: "Invalid Razorpay signature." }, { status: 400 });
    }

    const payload = JSON.parse(body) as RazorpayWebhookPayload;
    const eventType = payload.event || "razorpay.event";
    const subscriptionEntity = payload.payload?.subscription?.entity;
    const paymentEntity = payload.payload?.payment?.entity;
    const eventId =
      eventHeaderId ||
      [eventType, subscriptionEntity?.id, paymentEntity?.id, payload.created_at].filter(Boolean).join(":") ||
      randomUUID();
    const prisma = getPrisma();
    const id = paymentEventId("razorpay", eventId);
    const alreadyProcessed = await prisma.paymentEvent.findUnique({ where: { id } });

    if (alreadyProcessed?.processed) {
      return NextResponse.json({ received: true, deduped: true });
    }

    await prisma.paymentEvent.upsert({
      where: { id },
      create: {
        id,
        provider: "razorpay",
        type: eventType,
        payload,
      },
      update: {},
    });

    const workspaceId = subscriptionEntity?.notes?.workspaceId;
    const plan = subscriptionEntity?.notes?.planId || "growth";

    if (workspaceId && subscriptionEntity?.id) {
      await prisma.subscription.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          provider: "razorpay",
          plan,
          status: subscriptionEntity.status || eventType,
          razorpaySubscriptionId: subscriptionEntity.id,
          currentPeriodEnd: timestampToDate(subscriptionEntity.current_end || subscriptionEntity.end_at),
        },
        update: {
          provider: "razorpay",
          plan,
          status: subscriptionEntity.status || eventType,
          razorpaySubscriptionId: subscriptionEntity.id,
          currentPeriodEnd: timestampToDate(subscriptionEntity.current_end || subscriptionEntity.end_at),
        },
      });

      await prisma.auditLog.create({
        data: {
          workspaceId,
          action: `razorpay.${eventType}`,
          entity: "subscription",
          metadata: {
            subscriptionId: subscriptionEntity.id,
            paymentId: paymentEntity?.id,
            status: subscriptionEntity.status,
          },
        },
      });
      await sendBillingStatusEmail({
        workspaceId,
        provider: "razorpay",
        plan,
        status: subscriptionEntity.status || eventType,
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
    return NextResponse.json({ error: "Razorpay webhook processing failed." }, { status: 400 });
  }
}

function timestampToDate(value?: number | null) {
  return value ? new Date(value * 1000) : null;
}
