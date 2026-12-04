import { getPrisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { sendLoggedEmail } from "@/lib/lifecycle-email";

const DUNNING_SCHEDULE: Array<{ day: number; subject: string; tone: string }> = [
  { day: 3, subject: "Action needed: your Terravyr payment is past due", tone: "reminder" },
  { day: 7, subject: "Service risk: Terravyr workspace will be suspended", tone: "warning" },
  { day: 14, subject: "Final notice before suspension", tone: "final" },
];

export type DunningRow = {
  id: string;
  workspaceId: string;
  status: string | null;
  plan: string | null;
  provider: string | null;
  dunningStage?: string | null;
  dunningLastSentAt?: Date | null;
  currentPeriodEnd?: Date | null;
};

export async function runDunningSweep(now: Date = new Date()) {
  const prisma = getPrisma();
  const pastDue = await prisma.subscription.findMany({
    where: { status: "past_due" },
  });

  let sentCount = 0;
  for (const sub of pastDue) {
    const stage = DUNNING_SCHEDULE.find((item) => item.day === nextStageFor(sub.dunningStage));
    if (!stage) continue;
    const lastSent = sub.dunningLastSentAt;
    const elapsedMs = lastSent ? now.getTime() - lastSent.getTime() : Number.POSITIVE_INFINITY;
    const requiredMs = stage.day * 24 * 60 * 60 * 1000;
    if (lastSent && elapsedMs < requiredMs) continue;
    const result = await sendDunningEmail(sub.workspaceId, stage.subject, stage.tone);
    if (result.sent) {
      sentCount += 1;
      await prisma.subscription.update({
        where: { id: sub.id },
        data: {
          dunningStage: `day_${stage.day}`,
          dunningLastSentAt: now,
        },
      });
      await prisma.auditLog.create({
        data: {
          workspaceId: sub.workspaceId,
          action: `dunning.day_${stage.day}`,
          entity: "subscription",
          metadata: { tone: stage.tone, stage: `day_${stage.day}` },
        },
      });
    }
  }

  if (sentCount) logger.info({ sentCount }, "Dunning sweep sent reminders");
  return { sentCount };
}

function nextStageFor(currentStage: string | null) {
  if (!currentStage) return 3;
  const match = currentStage.match(/^day_(\d+)$/);
  if (!match) return 3;
  const current = Number(match[1]);
  if (current >= 14) return null;
  return current < 3 ? 3 : current < 7 ? 7 : 14;
}

async function sendDunningEmail(workspaceId: string, subject: string, tone: string) {
  const prisma = getPrisma();
  const memberships = await prisma.membership.findMany({
    where: { workspaceId, role: { in: ["OWNER", "ADMIN"] } },
    include: { user: { select: { email: true } }, workspace: { select: { name: true } } },
    take: 8,
  });
  const recipients = [...new Set(memberships.map((m) => m.user.email))];
  if (!recipients.length) return { sent: false };
  const workspaceName = memberships[0]?.workspace.name ?? "your workspace";
  const body = [
    `Hello ${workspaceName} admin,`,
    "",
    tone === "final"
      ? "Your Terravyr subscription is 14 days past due. Workspace will be suspended within 48 hours unless payment is recovered."
      : tone === "warning"
        ? "Your Terravyr subscription is 7 days past due. Please update your payment method to keep evidence capture active."
        : "Your Terravyr subscription is past due. Please update your payment method or contact billing@terravyr.com for help.",
    "",
    "You can update payment at any time from the workspace Billing page or via the Stripe billing portal.",
    "",
    "— Terravyr Billing",
  ].join("\n");

  const results = await Promise.all(
    recipients.map((to) =>
      sendLoggedEmail({ workspaceId, message: { to, subject, text: body } }),
    ),
  );
  return { sent: results.some((r) => r.sent) };
}
