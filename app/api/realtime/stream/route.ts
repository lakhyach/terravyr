import { getSessionUser, peekSessionSid } from "@/lib/session";
import { getPrisma } from "@/lib/db";
import { attachSseClient } from "@/lib/realtime-hub";
import { formatSseEvent, type UsageChannelEvent } from "@/lib/sse-format";
import { isConfigured } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const workspaceId = user.workspaceId;
  const userId = user.id;
  const sid = await peekSessionSid();
  const encoder = new TextEncoder();

  // Capture the session version at connect; if it changes (logout-all-devices,
  // password change, forced revocation) we terminate the live stream — no stale
  // realtime delivery to a revoked session.
  const connectVersion =
    (await getPrisma().user.findUnique({ where: { id: userId }, select: { sessionVersion: true } }))
      ?.sessionVersion ?? 0;

  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // closed
        }
      };

      const hello: UsageChannelEvent = {
        type: "usage.warning",
        workspaceId,
        payload: { status: "connected", user: user.email },
        occurredAt: new Date().toISOString(),
      };
      send(formatSseEvent(hello));

      const heartbeat = setInterval(() => {
        if (!isConfigured("REDIS_URL")) {
          send(formatSseEvent({
            type: "workspace.refresh",
            workspaceId,
            payload: {},
            occurredAt: new Date().toISOString(),
          }));
        } else {
          send(`: heartbeat ${Date.now()}\n\n`);
        }
      }, 20_000);

      // Periodically re-validate the session; terminate immediately if revoked.
      const authCheck = setInterval(async () => {
        try {
          const u = await getPrisma().user.findUnique({
            where: { id: userId },
            select: { sessionVersion: true },
          });
          let revoked = !u || u.sessionVersion !== connectVersion;
          // Selective device revocation: this specific session may be revoked.
          if (!revoked && sid) {
            const ds = await getPrisma().deviceSession.findUnique({
              where: { id: sid },
              select: { revokedAt: true },
            });
            if (!ds || ds.revokedAt) revoked = true;
          }
          if (revoked) {
            send("event: session.revoked\ndata: {\"reason\":\"session revoked\"}\n\n");
            abort();
          }
        } catch {
          // transient DB error — keep the connection; next tick re-checks
        }
      }, 10_000);

      const detach = attachSseClient(workspaceId, {
        send: (chunk: string) => {
          try {
            const parsed = JSON.parse(chunk) as UsageChannelEvent;
            send(formatSseEvent(parsed));
          } catch {
            // ignore malformed
          }
        },
        close: () => {
          clearInterval(heartbeat);
          clearInterval(authCheck);
        },
      });

      const abort = () => {
        clearInterval(heartbeat);
        clearInterval(authCheck);
        detach();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      // @ts-expect-error attach to runtime for cleanup
      controller.__abort = abort;
    },
    cancel() {
      const controller = this as unknown as { __abort?: () => void };
      controller.__abort?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
