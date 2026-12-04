import "../load-runtime-env";
import { randomUUID } from "node:crypto";
import { getPrisma } from "../../lib/db";
import { deliverWebhook } from "../../lib/webhooks";

async function main() {
  const prisma = getPrisma();
  const lockToken = randomUUID();
  const dueDeliveries = await prisma.$queryRaw<Array<{ id: string }>>`
    UPDATE "WebhookDelivery"
    SET status = 'processing',
        "lockedAt" = now(),
        "lockToken" = ${lockToken},
        "updatedAt" = now()
    WHERE id IN (
      SELECT id
      FROM "WebhookDelivery"
      WHERE attempts < 8
        AND "nextAttemptAt" <= now()
        AND (
          status IN ('queued', 'delivery_failed')
          OR (status = 'processing' AND "lockedAt" < now() - interval '15 minutes')
        )
      ORDER BY "nextAttemptAt" ASC
      LIMIT 50
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id
  `;

  await Promise.allSettled(dueDeliveries.map((delivery) => deliverWebhook(delivery.id)));

  if (dueDeliveries.length) {
    await prisma.webhookDelivery.updateMany({
      where: {
        lockToken,
        status: "processing",
      },
      data: {
        status: "delivery_failed",
        lockToken: null,
        lockedAt: null,
        lastError: "Webhook retry worker stopped before delivery completed.",
        nextAttemptAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });
  }

  const exhausted = await prisma.webhookDelivery.updateMany({
    where: {
      status: { in: ["queued", "delivery_failed", "processing"] },
      attempts: { gte: 8 },
    },
    data: {
      status: "dead_letter",
      lockToken: null,
      lockedAt: null,
    },
  });

  await prisma.$disconnect();
  console.log(`Processed ${dueDeliveries.length} webhook deliveries; dead-lettered ${exhausted.count}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
