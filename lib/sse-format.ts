export type UsageChannelEvent = {
  type:
    | "usage.warning"
    | "subscription.changed"
    | "supplier.created"
    | "supplier.updated"
    | "supplier.bulk_imported"
    | "plot.created"
    | "evidence.uploaded"
    | "evidence.extracted"
    | "ai.job.completed"
    | "review_packet.created"
    | "review_packet.received"
    | "review_packet.approved"
    | "review_packet.rejected"
    | "review_packet.comment_added"
    | "report.exported"
    | "audit.appended"
    | "member.invited"
    | "supplier_portal.created"
    | "supplier_portal.responded";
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
