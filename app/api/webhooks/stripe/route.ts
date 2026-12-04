import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { sendBillingStatusEmail } from "@/lib/billing-email";
import { InfrastructureError, requireEnv } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { paymentEventId } from "@/lib/payments";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

type StripeSubscriptionPayload = {
  id: string;
  status: string;
  metadata?: Record<string, string>;
  customer?: string | { id: string } | null;
  current_period_end?: number | null;
  items?: { data: Array<{ current_period_end?: number | null }> };
};

type StripeInvoicePayload = {
  id: string;
  customer?: string | { id: string } | null;
  subscription?: string | { id: string } | null;
  status?: string | null;
  metadata?: Record<string, string> | null;
  amount_due?: number | null;
  amount_paid?: number | null;
  hosted_invoice_url?: string | null;
  lines?: {
    data?: Array<{
      period?: {
        end?: number | null;
      };
    }>;
  };
  parent?: {
    subscription_details?: {
      subscription?: string | null;
      metadata?: Record<string, string> | null;
    } | null;
  } | null;
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const signature = request.headers.get("stripe-signature");
    const { STRIPE_WEBHOOK_SECRET } = requireEnv(["STRIPE_WEBHOOK_SECRET"], "Stripe webhook verification");

    if (!signature) {
      return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
    }

    const stripe = getStripe();
    const event = stripe.webhooks.constructEvent(body, signature, STRIPE_WEBHOOK_SECRET);
    const prisma = getPrisma();
    const alreadyProcessed = await prisma.stripeEvent.findUnique({ where: { id: event.id } });

    if (alreadyProcessed?.processed) {
      return NextResponse.json({ received: true, deduped: true });
    }

    await prisma.stripeEvent.upsert({
      where: { id: event.id },
      create: {
        id: event.id,
        type: event.type,
        payload: {
          id: event.id,
          type: event.type,
          created: event.created,
        },
      },
      update: {},
    });

    await prisma.paymentEvent.upsert({
      where: { id: paymentEventId("stripe", event.id) },
      create: {
        id: paymentEventId("stripe", event.id),
        provider: "stripe",
        type: event.type,
        payload: {
          id: event.id,
          type: event.type,
          created: event.created,
        },
      },
      update: {},
    });

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as {
        id: string;
        metadata?: Record<string, string>;
        subscription?: string | { id: string };
      };
      const workspaceId = session.metadata?.workspaceId;
      const plan = session.metadata?.planId || "growth";

      if (workspaceId && session.subscription) {
        await prisma.subscription.upsert({
          where: { workspaceId },
          create: {
            workspaceId,
            provider: "stripe",
            plan,
            status: "active",
            stripeSubscriptionId:
              typeof session.subscription === "string" ? session.subscription : session.subscription.id,
          },
          update: {
            provider: "stripe",
            plan,
            status: "active",
            stripeSubscriptionId:
              typeof session.subscription === "string" ? session.subscription : session.subscription.id,
          },
        });

        await prisma.auditLog.create({
          data: {
            workspaceId,
            action: "stripe.checkout.completed",
            entity: "subscription",
            metadata: {
              target: plan,
              checkoutSessionId: session.id,
            },
          },
        });
        await sendBillingStatusEmail({
          workspaceId,
          provider: "stripe",
          plan,
          status: "active",
          eventType: event.type,
        });
      }
    }

    if (event.type.startsWith("customer.subscription.")) {
      const subscription = event.data.object as StripeSubscriptionPayload;
      const workspaceId = subscription.metadata?.workspaceId;

      if (workspaceId) {
        const periodEnd = stripeSubscriptionPeriodEnd(subscription);

        await prisma.subscription.upsert({
          where: { workspaceId },
          create: {
            workspaceId,
            provider: "stripe",
            plan: subscription.metadata?.planId || "growth",
            status: subscription.status,
            stripeSubscriptionId: subscription.id,
            currentPeriodEnd: periodEnd,
          },
          update: {
            provider: "stripe",
            plan: subscription.metadata?.planId || "growth",
            status: subscription.status,
            stripeSubscriptionId: subscription.id,
            currentPeriodEnd: periodEnd,
          },
        });

        await prisma.auditLog.create({
          data: {
            workspaceId,
            action: `stripe.${event.type}`,
            entity: "subscription",
            metadata: {
              target: subscription.id,
              status: subscription.status,
            },
          },
        });
        await sendBillingStatusEmail({
          workspaceId,
          provider: "stripe",
          plan: subscription.metadata?.planId || "growth",
          status: subscription.status,
          eventType: event.type,
        });
      }
    }

    if (event.type === "invoice.payment_failed" || event.type === "invoice.payment_succeeded") {
      const invoice = event.data.object as StripeInvoicePayload;
      const resolved = await resolveInvoiceWorkspace(prisma, invoice);

      if (resolved) {
        const status = event.type === "invoice.payment_failed" ? "past_due" : "active";
        const currentPeriodEnd = invoicePeriodEnd(invoice);

        await prisma.subscription.upsert({
          where: { workspaceId: resolved.workspaceId },
          create: {
            workspaceId: resolved.workspaceId,
            provider: "stripe",
            plan: resolved.plan,
            status,
            stripeSubscriptionId: resolved.subscriptionId || undefined,
            currentPeriodEnd,
          },
          update: {
            provider: "stripe",
            plan: resolved.plan,
            status,
            ...(resolved.subscriptionId ? { stripeSubscriptionId: resolved.subscriptionId } : {}),
            ...(currentPeriodEnd ? { currentPeriodEnd } : {}),
          },
        });

        await prisma.auditLog.create({
          data: {
            workspaceId: resolved.workspaceId,
            action: `stripe.${event.type}`,
            entity: "subscription",
            metadata: {
              invoiceId: invoice.id,
              subscriptionId: resolved.subscriptionId,
              customerId: resolved.customerId,
              invoiceStatus: invoice.status,
              amountDue: invoice.amount_due,
              amountPaid: invoice.amount_paid,
              hostedInvoiceUrl: invoice.hosted_invoice_url,
            },
          },
        });
        await sendBillingStatusEmail({
          workspaceId: resolved.workspaceId,
          provider: "stripe",
          plan: resolved.plan,
          status,
          eventType: event.type,
        });
      }
    }

    await prisma.stripeEvent.update({
      where: { id: event.id },
      data: { processed: true },
    });
    await prisma.paymentEvent.update({
      where: { id: paymentEventId("stripe", event.id) },
      data: { processed: true },
    });

    return NextResponse.json({
      received: true,
      type: event.type,
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Stripe webhook processing failed." }, { status: 400 });
  }
}

function stripeSubscriptionPeriodEnd(subscription: StripeSubscriptionPayload) {
  const timestamp = subscription.current_period_end || subscription.items?.data[0]?.current_period_end;
  return timestamp ? new Date(timestamp * 1000) : null;
}

function invoicePeriodEnd(invoice: StripeInvoicePayload) {
  const timestamp = invoice.lines?.data?.find((line) => line.period?.end)?.period?.end;
  return timestamp ? new Date(timestamp * 1000) : null;
}

async function resolveInvoiceWorkspace(prisma: ReturnType<typeof getPrisma>, invoice: StripeInvoicePayload) {
  const subscriptionId = stripeObjectId(invoice.subscription) || invoice.parent?.subscription_details?.subscription || null;
  const customerId = stripeObjectId(invoice.customer);
  const metadata = invoice.metadata || invoice.parent?.subscription_details?.metadata || {};

  if (metadata.workspaceId) {
    return {
      workspaceId: metadata.workspaceId,
      plan: metadata.planId || "growth",
      subscriptionId,
      customerId,
    };
  }

  if (subscriptionId) {
    const subscription = await prisma.subscription.findFirst({
      where: { stripeSubscriptionId: subscriptionId },
      select: {
        workspaceId: true,
        plan: true,
      },
    });

    if (subscription) {
      return {
        workspaceId: subscription.workspaceId,
        plan: subscription.plan || "growth",
        subscriptionId,
        customerId,
      };
    }
  }

  if (customerId) {
    const workspace = await prisma.workspace.findFirst({
      where: { stripeCustomerId: customerId },
      select: {
        id: true,
        subscription: {
          select: {
            plan: true,
            stripeSubscriptionId: true,
          },
        },
      },
    });

    if (workspace) {
      return {
        workspaceId: workspace.id,
        plan: workspace.subscription?.plan || "growth",
        subscriptionId: subscriptionId || workspace.subscription?.stripeSubscriptionId || null,
        customerId,
      };
    }
  }

  return null;
}

function stripeObjectId(value: string | { id: string } | null | undefined) {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}
