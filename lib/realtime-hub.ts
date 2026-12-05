import { getRedisConnection } from "@/lib/queue";
import { isConfigured } from "@/lib/env";

const CHANNEL_PREFIX = "terravyr:realtime:";

export type SseClient = {
  send: (chunk: string) => void;
  close: () => void;
};

// Store state in globalThis so it survives Next.js / Turbopack HMR module reloads.
// Without this, a hot-reload of this module resets clients/subscriber/subscribedChannels
// and any open SSE connections lose their server-side registration — meaning pub/sub
// events can no longer reach connected browsers until they reconnect.
const globalHub = globalThis as unknown as {
  _realtimeHubClients?: Map<string, Set<SseClient>>;
  _realtimeHubSubscriber?: ReturnType<typeof getRedisConnection> | null;
  _realtimeHubSubscribedChannels?: Set<string>;
};

if (!globalHub._realtimeHubClients) {
  globalHub._realtimeHubClients = new Map();
}
if (!globalHub._realtimeHubSubscribedChannels) {
  globalHub._realtimeHubSubscribedChannels = new Set();
}
if (globalHub._realtimeHubSubscriber === undefined) {
  globalHub._realtimeHubSubscriber = null;
}

const clients = globalHub._realtimeHubClients;
const subscribedChannels = globalHub._realtimeHubSubscribedChannels;

function ensureSubscriber() {
  if (globalHub._realtimeHubSubscriber) return globalHub._realtimeHubSubscriber;
  const redis = getRedisConnection().duplicate();
  redis.on("message", (channel, message) => {
    if (!channel.startsWith(CHANNEL_PREFIX)) return;
    const workspaceId = channel.slice(CHANNEL_PREFIX.length);
    const set = clients.get(workspaceId);
    if (!set || !set.size) return;
    for (const client of set) {
      try {
        client.send(message);
      } catch {
        // ignore
      }
    }
  });
  redis.on("error", () => undefined);
  globalHub._realtimeHubSubscriber = redis;
  return redis;
}

export function attachSseClient(workspaceId: string, client: SseClient) {
  let set = clients.get(workspaceId);
  if (!set) {
    set = new Set();
    clients.set(workspaceId, set);
  }
  set.add(client);
  const channel = `${CHANNEL_PREFIX}${workspaceId}`;
  if (isConfigured("REDIS_URL") && !subscribedChannels.has(channel)) {
    subscribedChannels.add(channel);
    ensureSubscriber().subscribe(channel).catch(() => {
      subscribedChannels.delete(channel);
    });
  }
  return () => {
    const s = clients.get(workspaceId);
    s?.delete(client);
    if (s && s.size === 0) {
      clients.delete(workspaceId);
    }
  };
}

export function publishLocalRealtime(workspaceId: string, message: string) {
  const set = clients.get(workspaceId);
  if (!set) return;
  for (const client of set) {
    try {
      client.send(message);
    } catch {
      // Ignore a client that disconnected during delivery.
    }
  }
}
