import { logger } from "@/lib/logger";

export async function trackServerEvent({
  event,
  distinctId,
  properties,
}: {
  event: string;
  distinctId: string;
  properties?: Record<string, unknown>;
}) {
  const apiKey = process.env.POSTHOG_API_KEY;
  const host = (process.env.POSTHOG_HOST || "https://app.posthog.com").replace(/\/$/, "");

  if (!apiKey) return;

  try {
    const response = await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        event,
        distinct_id: distinctId,
        properties,
      }),
    });

    if (!response.ok) {
      logger.warn({ event, status: response.status }, "PostHog event rejected");
    }
  } catch (error) {
    logger.warn({ error, event }, "PostHog event delivery failed");
  }
}
