"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type LiveNotification = {
  type: string;
  payload: Record<string, unknown>;
  occurredAt: string;
};

export function LiveStream({ enabled = true }: { enabled?: boolean }) {
  const router = useRouter();
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<LiveNotification | null>(null);
  const reconnectAttempts = useRef(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    let source: EventSource | null = null;

    const connect = () => {
      if (cancelled) return undefined;
      source = new EventSource("/api/realtime/stream");
      source.onopen = () => {
        setConnected(true);
        reconnectAttempts.current = 0;
        if (typeof document !== "undefined") {
          document.documentElement.dataset.liveConnected = "true";
        }
      };
      const handle = (event: MessageEvent) => {
        try {
          const parsed = JSON.parse(event.data) as LiveNotification;
          setLastEvent(parsed);
          // Broadcast every event on a window channel so live list components can
          // apply an URGENT local update (immune to router.refresh() transition
          // starvation under the heavy client runtime). router.refresh() still
          // runs below to refresh KPIs/analytics and other server surfaces.
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("terravyr:realtime", { detail: parsed }));
          }
          const refreshable = new Set([
            "workspace.refresh",
            "supplier.created",
            "supplier.updated",
            "supplier.bulk_imported",
            "plot.created",
            "evidence.uploaded",
            "evidence.extracted",
            "ai.job.completed",
            "subscription.changed",
            "review_packet.received",
            "review_packet.created",
            "review_packet.approved",
            "review_packet.rejected",
            "review_packet.comment_added",
            "report.exported",
            "member.invited",
            "supplier_portal.created",
            "supplier_portal.responded",
            "webhook.delivered",
            "scim.user.created",
            "scim.user.updated",
            "scim.group.created",
          ]);
          if (refreshable.has(parsed.type)) {
            router.refresh();
          }
        } catch {
          // ignore parse
        }
      };
      source.onmessage = handle;
      source.onerror = () => {
        setConnected(false);
        if (typeof document !== "undefined") {
          document.documentElement.dataset.liveConnected = "false";
        }
        source?.close();
        if (cancelled) return;
        reconnectAttempts.current = Math.min(reconnectAttempts.current + 1, 5);
        setTimeout(connect, 1000 * Math.min(8, reconnectAttempts.current));
      };
      return () => source?.close();
    };

    const cleanup = connect();
    return () => {
      cancelled = true;
      if (typeof cleanup === "function") cleanup();
    };
  }, [enabled, router]);

  return { connected, lastEvent };
}
