/**
 * Slack Webhook Notifications
 *
 * Sends formatted Slack messages via Incoming Webhooks for key compliance events.
 * Configure SLACK_WEBHOOK_URL in environment variables (workspace-level setting).
 *
 * Supported events:
 * - evidence.uploaded — new document submitted
 * - supplier.portal_submitted — supplier completes portal form
 * - deforestation.alert — GFW alert triggered for a plot
 * - workflow.approved / workflow.rejected — workflow step decision
 * - report.generated — new audit pack created
 * - evidence.expiring — document expiry 30/7/1 days out
 */

import { assertPublicHttpsUrl } from "@/lib/network-security";

export type SlackEventType =
  | "evidence.uploaded"
  | "supplier.portal_submitted"
  | "deforestation.alert"
  | "workflow.approved"
  | "workflow.rejected"
  | "report.generated"
  | "evidence.expiring"
  | "supplier.added"
  | "system.alert";

export type SlackNotification = {
  event: SlackEventType;
  title: string;
  message: string;
  url?: string;           // Deep link into the app
  urgency?: "low" | "normal" | "high";
  fields?: Array<{ label: string; value: string }>;
};

const EVENT_EMOJI: Record<SlackEventType, string> = {
  "evidence.uploaded": ":page_facing_up:",
  "supplier.portal_submitted": ":white_check_mark:",
  "deforestation.alert": ":warning:",
  "workflow.approved": ":green_heart:",
  "workflow.rejected": ":x:",
  "report.generated": ":bar_chart:",
  "evidence.expiring": ":alarm_clock:",
  "supplier.added": ":handshake:",
  "system.alert": ":rotating_light:",
};

const URGENCY_COLOR: Record<string, string> = {
  low: "#94a3b8",
  normal: "#14532d",
  high: "#dc2626",
};

/**
 * Send a Slack notification via Incoming Webhook URL.
 *
 * @param webhookUrl - Slack Incoming Webhook URL (from workspace settings or env)
 * @param notification - Notification payload
 */
export async function sendSlackNotification(
  webhookUrl: string,
  notification: SlackNotification,
): Promise<{ sent: boolean; error?: string }> {
  try {
    // Security: only allow HTTPS URLs
    await assertPublicHttpsUrl(webhookUrl, "Slack webhook");
    if (!webhookUrl.includes("hooks.slack.com")) {
      throw new Error("Only Slack Incoming Webhook URLs (hooks.slack.com) are allowed");
    }

    const emoji = EVENT_EMOJI[notification.event] ?? ":bell:";
    const color = URGENCY_COLOR[notification.urgency ?? "normal"];
    const appUrl = process.env.APP_URL ?? "https://app.terravyr.com";

    const attachment: Record<string, unknown> = {
      color,
      fallback: `${notification.title}: ${notification.message}`,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `${emoji} *${notification.title}*\n${notification.message}`,
          },
        },
      ],
    };

    if (notification.fields && notification.fields.length > 0) {
      (attachment.blocks as unknown[]).push({
        type: "section",
        fields: notification.fields.map(f => ({
          type: "mrkdwn",
          text: `*${f.label}*\n${f.value}`,
        })),
      });
    }

    if (notification.url) {
      (attachment.blocks as unknown[]).push({
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "View in Terravyr" },
            url: notification.url.startsWith("http") ? notification.url : `${appUrl}${notification.url}`,
          },
        ],
      });
    }

    const payload = {
      attachments: [attachment],
    };

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text();
      return { sent: false, error: `Slack API error ${response.status}: ${text}` };
    }

    return { sent: true };
  } catch (error) {
    return { sent: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

/**
 * Send Slack notification to all configured workspaces.
 * Reads SLACK_WEBHOOK_URL from workspace settings or env fallback.
 */
export async function notifyWorkspaceSlack(params: {
  workspaceSlackWebhook?: string | null;
  notification: SlackNotification;
}): Promise<{ sent: boolean }> {
  const webhookUrl = params.workspaceSlackWebhook ?? process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return { sent: false };

  const result = await sendSlackNotification(webhookUrl, params.notification);
  return { sent: result.sent };
}

// ─── Pre-built notification templates ────────────────────────────────────

export function buildDeforestationAlertNotification(params: {
  plotId: string;
  supplierName: string;
  alertType: string;
  country: string;
}): SlackNotification {
  return {
    event: "deforestation.alert",
    title: "Deforestation Alert Detected",
    message: `A ${params.alertType} alert has been detected for a plot from *${params.supplierName}* in ${params.country}.`,
    url: `/plots/${params.plotId}`,
    urgency: "high",
    fields: [
      { label: "Supplier", value: params.supplierName },
      { label: "Country", value: params.country },
      { label: "Alert Type", value: params.alertType },
    ],
  };
}

export function buildEvidenceExpiryNotification(params: {
  count: number;
  daysUntilExpiry: number;
  workspaceName: string;
}): SlackNotification {
  return {
    event: "evidence.expiring",
    title: `Evidence Expiry Warning`,
    message: `${params.count} evidence document${params.count > 1 ? "s" : ""} in *${params.workspaceName}* expire within ${params.daysUntilExpiry} day${params.daysUntilExpiry > 1 ? "s" : ""}.`,
    url: "/evidence?filter=expiring",
    urgency: params.daysUntilExpiry <= 7 ? "high" : "normal",
  };
}

export function buildPortalSubmittedNotification(params: {
  supplierName: string;
  supplierId: string;
}): SlackNotification {
  return {
    event: "supplier.portal_submitted",
    title: "Supplier Portal Submission",
    message: `*${params.supplierName}* has completed their compliance portal submission.`,
    url: `/suppliers/${params.supplierId}`,
    urgency: "normal",
    fields: [{ label: "Supplier", value: params.supplierName }],
  };
}
