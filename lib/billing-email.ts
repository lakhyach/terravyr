import { getPrisma } from "@/lib/db";
import { sendLoggedEmail } from "@/lib/lifecycle-email";
import { humanizeStatus } from "@/lib/labels";

type BillingEmailInput = {
  workspaceId: string;
  provider: string;
  plan: string;
  status: string;
  eventType: string;
};

export async function sendBillingStatusEmail({
  workspaceId,
  provider,
  plan,
  status,
  eventType,
}: BillingEmailInput) {
  // eventType is used for internal logging/auditing only and is intentionally
  // never included in the customer-facing email body.
  void eventType;
  const prisma = getPrisma();
  const memberships = await prisma.membership.findMany({
    where: {
      workspaceId,
      role: { in: ["OWNER", "ADMIN"] },
    },
    select: {
      user: {
        select: {
          email: true,
        },
      },
    },
    take: 8,
  });
  const recipients = [...new Set(memberships.map((membership) => membership.user.email))];

  if (!recipients.length) {
    return { sent: false, reason: "No owner or admin recipients." };
  }

  const providerLabel = provider[0]?.toUpperCase() + provider.slice(1);
  const planLabel = humanizeStatus(plan); // e.g. "Growth Plan"
  const statusSentence =
    status === "active"
      ? "is now active."
      : status === "past_due"
        ? "has a payment due. Please update your payment method from the Billing page to avoid interruption."
        : status === "canceled" || status === "cancelled"
          ? "has been cancelled. You can resubscribe at any time from the Billing page."
          : status === "trialing"
            ? "is in its trial period."
            : "has been updated.";

  const subject = `Your Terravyr ${planLabel} subscription`;
  const text = [
    `Your Terravyr ${planLabel} subscription ${statusSentence}`,
    `Payment method: ${providerLabel}.`,
    "Review your plan and billing details anytime from the Billing page in your workspace.",
    "",
    "— Terravyr Billing",
  ].join("\n");

  const deliveries = await Promise.all(
    recipients.map((recipient) =>
      sendLoggedEmail({
        workspaceId,
        message: {
          to: recipient,
          subject,
          text,
        },
      }),
    ),
  );

  return {
    sent: deliveries.some((delivery) => delivery.sent),
    recipients: recipients.length,
  };
}
