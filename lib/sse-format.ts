export type UsageChannelEvent = {
  type: string;
  workspaceId: string;
  payload: Record<string, unknown>;
  occurredAt: string;
};

export function formatSseEvent(event: UsageChannelEvent) {
  // Use the standard unnamed "message" event so the client's source.onmessage
  // handler fires for every event.  The event type is carried inside the JSON
  // data payload and is used by useLiveStream for route-refresh decisions.
  return `data: ${JSON.stringify(event)}\n\n`;
}
