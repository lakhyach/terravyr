import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { publishRealtime } from "@/lib/realtime";
import { assertPublicHttpsUrl } from "@/lib/network-security";
import { decryptSecret } from "@/lib/secret-vault";

export type WebhookEvent = {
  workspaceId: string;
  eventType: string;
  payload: Record<string, unknown>;
};

export async function enqueueWebhookEvent(event: WebhookEvent) {
  const prisma = getPrisma();
  const endpoints = await prisma.webhookEndpoint.findMany({
    where: {
      workspaceId: event.workspaceId,
      status: { in: ["active", "pending_verification"] },
      events: { has: event.eventType },
    },
  });

  if (!endpoints.length) return [];

  return prisma.webhookDelivery.createManyAndReturn({
    data: endpoints.map((endpoint) => ({
      workspaceId: event.workspaceId,
      endpointId: endpoint.id,
      eventType: event.eventType,
      payload: event.payload as Prisma.InputJsonValue,
      status: "queued",
    })),
  });
}

export async function deliverWebhook(deliveryId: string) {
  const prisma = getPrisma();
  const delivery = await prisma.webhookDelivery.findUnique({
    where: { id: deliveryId },
    include: { endpoint: true },
  });

  if (!delivery) return;

  const body = JSON.stringify({
    id: delivery.id,
    type: delivery.eventType,
    createdAt: delivery.createdAt.toISOString(),
    data: delivery.payload,
  });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signingSecret = await decryptSecret(delivery.endpoint.secretEncrypted);
  const signature = await signWebhook(`${timestamp}.${body}`, signingSecret);

  try {
    await assertPublicHttpsUrl(delivery.endpoint.url, "Webhook delivery");
    const response = await fetch(delivery.endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Terravyr-Webhooks/1.0",
        "X-Terravyr-Event": delivery.eventType,
        "X-Terravyr-Timestamp": timestamp,
        "X-Terravyr-Signature": signature,
      },
      body,
      signal: AbortSignal.timeout(10000),
    });

    const nextAttempts = delivery.attempts + 1;
    await prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        attempts: { increment: 1 },
        status: response.ok ? "delivered" : failedStatus(nextAttempts),
        lastStatusCode: response.status,
        lastError: response.ok ? null : await response.text().then((text) => text.slice(0, 500)).catch(() => null),
        deliveredAt: response.ok ? new Date() : null,
        nextAttemptAt: response.ok ? delivery.nextAttemptAt : nextAttempt(nextAttempts),
        lockToken: null,
        lockedAt: null,
      },
    });

    if (response.ok) {
      await prisma.webhookEndpoint.update({
        where: { id: delivery.endpointId },
        data: {
          status: "active",
          lastDeliveryAt: new Date(),
        },
      });
      await publishRealtime({
        workspaceId: delivery.workspaceId,
        type: "webhook.delivered",
        payload: { deliveryId: delivery.id, eventType: delivery.eventType, status: 200 },
        occurredAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    logger.warn({ error, deliveryId }, "Webhook delivery failed");
    const nextAttempts = delivery.attempts + 1;
    await prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        attempts: { increment: 1 },
        status: failedStatus(nextAttempts),
        lastError: error instanceof Error ? error.message.slice(0, 500) : "Unknown delivery error",
        nextAttemptAt: nextAttempt(nextAttempts),
        lockToken: null,
        lockedAt: null,
      },
    });
  }
}

function failedStatus(attempts: number) {
  return attempts >= 8 ? "dead_letter" : "delivery_failed";
}

function nextAttempt(attempts: number) {
  const minutes = Math.min(60, Math.max(1, 2 ** attempts));
  return new Date(Date.now() + minutes * 60 * 1000);
}

async function signWebhook(payload: string, secretHash: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secretHash),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// ─── Slack Notification Delivery ──────────────────────────────────────────

export type SlackMessage = {
  text: string;
  blocks?: SlackBlock[];
  channel?: string;
};

type SlackBlock = {
  type: string;
  text?: { type: string; text: string; emoji?: boolean };
  fields?: Array<{ type: string; text: string }>;
  accessory?: unknown;
};

/**
 * Send a message to a Slack webhook URL.
 * Uses the incoming webhooks API — no OAuth required.
 */
export async function sendSlackMessage(webhookUrl: string, message: SlackMessage): Promise<boolean> {
  if (!webhookUrl || !webhookUrl.startsWith("https://hooks.slack.com/")) {
    logger.warn({ webhookUrl: webhookUrl.slice(0, 30) }, "Invalid Slack webhook URL");
    return false;
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      logger.warn({ status: response.status, body }, "Slack webhook delivery failed");
      return false;
    }

    return true;
  } catch (err) {
    logger.warn({ err }, "Slack webhook fetch error");
    return false;
  }
}

/**
 * Build a Slack message for a compliance risk alert.
 */
export function buildSlackAlertMessage(params: {
  workspaceName: string;
  alertType: string;
  severity: "info" | "warning" | "critical";
  title: string;
  description: string;
  url?: string;
}): SlackMessage {
  const icons = { info: ":information_source:", warning: ":warning:", critical: ":red_circle:" };
  const icon = icons[params.severity];

  const blocks: SlackBlock[] = [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `${icon} *${params.title}*\n${params.description}`,
      },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Workspace:*\n${params.workspaceName}` },
        { type: "mrkdwn", text: `*Severity:*\n${params.severity.toUpperCase()}` },
      ],
    },
  ];

  if (params.url) {
    blocks.push({
      type: "section",
      text: { type: "mrkdwn", text: `<${params.url}|View in Terravyr →>` },
    });
  }

  return {
    text: `${icon} ${params.title} — ${params.workspaceName}`,
    blocks,
  };
}

/**
 * Deliver a Slack notification to all Slack-type webhook endpoints for a workspace.
 * Finds endpoints that have the "slack" type or match slack.com domain.
 */
export async function notifySlack(
  workspaceId: string,
  message: SlackMessage,
): Promise<number> {
  const prisma = getPrisma();
  const endpoints = await prisma.webhookEndpoint.findMany({
    where: {
      workspaceId,
      status: "active",
    },
  });

  let delivered = 0;
  for (const endpoint of endpoints) {
    if (endpoint.url.includes("hooks.slack.com")) {
      const ok = await sendSlackMessage(endpoint.url, message);
      if (ok) delivered++;
    }
  }

  return delivered;
}
