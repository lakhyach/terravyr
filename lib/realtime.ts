import { getRedisConnection } from "@/lib/queue";
import { isConfigured } from "@/lib/env";
import { publishLocalRealtime } from "@/lib/realtime-hub";

const REALTIME_CHANNEL_PREFIX = "terravyr:realtime:";

export type RealtimeEvent = {
  workspaceId: string;
  type: string;
  payload: Record<string, unknown>;
  occurredAt: string;
};

export async function publishRealtime(event: RealtimeEvent) {
  if (!isConfigured("REDIS_URL")) {
    // The hub carries JSON in both transports: the SSE route formats the event
    // when sending it to a browser. Passing an already formatted SSE frame here
    // makes the route's JSON parser drop every local event silently.
    publishLocalRealtime(event.workspaceId, JSON.stringify(event));
    return;
  }

  try {
    const redis = getRedisConnection();
    // Bump the workspace snapshot-cache generation FIRST so any read triggered by
    // the event (router.refresh) recomputes fresh. Mirrors invalidateWorkspaceDataCache
    // in lib/workspace-data.ts (key: wsd:gen:{workspaceId}); INCR is atomic and
    // initializes a missing key to 1. This guarantees cache coverage for every
    // mutation that publishes a realtime event.
    await redis.incr(`wsd:gen:${event.workspaceId}`);
    const channel = `${REALTIME_CHANNEL_PREFIX}${event.workspaceId}`;
    await redis.publish(channel, JSON.stringify(event));
  } catch {
    // Pub/sub is best-effort; live UI falls back to router.refresh()
    publishLocalRealtime(event.workspaceId, JSON.stringify(event));
  }
}
