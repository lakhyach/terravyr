import { getRedisConnection } from "@/lib/queue";

const REALTIME_CHANNEL_PREFIX = "terravyr:realtime:";

export type RealtimeEvent = {
  workspaceId: string;
  type: string;
  payload: Record<string, unknown>;
  occurredAt: string;
};

export async function publishRealtime(event: RealtimeEvent) {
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
  }
}
