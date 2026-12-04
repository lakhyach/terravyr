import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError, requireEnv } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { paymentEventId, verifyRazorpaySubscriptionPayment } from "@/lib/payments";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export const runtime = "nodejs";

const confirmSchema = z.object({
  razorpay_payment_id: z.string().min(6),
  razorpay_subscription_id: z.string().min(6),
  razorpay_signature: z.string().min(32),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);

    const parsed = confirmSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Invalid Razorpay confirmation payload.", 422, parsed.error.flatten());

    const prisma = getPrisma();
    const subscription = await prisma.subscription.findUnique({
      where: { workspaceId: user.workspaceId },
    });

    if (!subscription?.razorpaySubscriptionId) {
      return NextResponse.json({ error: "No Razorpay subscription is awaiting verification." }, { status: 409 });
    }

    if (subscription.razorpaySubscriptionId !== parsed.data.razorpay_subscription_id) {
      return NextResponse.json({ error: "Razorpay subscription mismatch." }, { status: 409 });
    }

    const { RAZORPAY_KEY_SECRET } = requireEnv(["RAZORPAY_KEY_SECRET"], "Razorpay payment verification");
    const verified = verifyRazorpaySubscriptionPayment({
      paymentId: parsed.data.razorpay_payment_id,
      subscriptionId: subscription.razorpaySubscriptionId,
      signature: parsed.data.razorpay_signature,
      secret: RAZORPAY_KEY_SECRET,
    });

    if (!verified) return NextResponse.json({ error: "Razorpay signature verification failed." }, { status: 400 });

    await prisma.paymentEvent.upsert({
      where: { id: paymentEventId("razorpay", `checkout:${parsed.data.razorpay_payment_id}`) },
      create: {
        id: paymentEventId("razorpay", `checkout:${parsed.data.razorpay_payment_id}`),
        provider: "razorpay",
        type: "checkout.signature_verified",
        payload: {
          paymentId: parsed.data.razorpay_payment_id,
          subscriptionId: subscription.razorpaySubscriptionId,
          workspaceId: user.workspaceId,
        },
        processed: true,
      },
      update: { processed: true },
    });

    await prisma.subscription.update({
      where: { workspaceId: user.workspaceId },
      data: {
        provider: "razorpay",
        status: "authenticated",
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "razorpay.checkout.verified",
        entity: "subscription",
        metadata: {
          paymentId: parsed.data.razorpay_payment_id,
          subscriptionId: subscription.razorpaySubscriptionId,
        },
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Razorpay verification failed." }, { status: 500 });
  }
}
