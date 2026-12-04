"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Shared Copilot streaming core.
 *
 * Both Copilot surfaces — the app-wide floating {@link CopilotPanel} and the
 * full-page {@link CopilotConsole} — talk to the same `/api/ai/copilot`
 * Server-Sent-Events endpoint and previously each carried their own copy of the
 * fetch + stream-decode + message-state machine. This hook owns that logic once
 * so the two surfaces stay behaviourally identical and only differ in how they
 * render the conversation.
 *
 * The event vocabulary is a superset of what either surface needs: the panel
 * ignores `memory`/`reasoning`/`suggestions` (it never renders them), while the
 * console reads them. Unknown event types are skipped, matching the original
 * per-component behaviour.
 */

export type CopilotCitation = {
  entityType: string;
  entityId: string;
  entityName: string;
  url: string;
};

export type CopilotMemory = { priorTurns: number; lastTopic: string | null };

export type CopilotMessage = {
  role: "user" | "assistant";
  content: string;
  citations?: CopilotCitation[];
  reasoningSources?: string[];
  suggestions?: string[];
  deepResearch?: boolean;
  memory?: CopilotMemory;
  timestamp?: string;
  isStreaming?: boolean;
};

type UseCopilotStreamOptions = {
  /**
   * Transform the outgoing message body before it is sent (e.g. prefix a mode
   * tag like `[Executive mode] …`). The user-visible stored message keeps the
   * untransformed text.
   */
  transformOutgoing?: (text: string) => string;
};

export function useCopilotStream(options: UseCopilotStreamOptions = {}) {
  const { transformOutgoing } = options;
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;
      setError("");
      const now = new Date().toISOString();
      setMessages((prev) => [
        ...prev,
        { role: "user", content: trimmed, timestamp: now },
        { role: "assistant", content: "", citations: [], timestamp: now, isStreaming: true },
      ]);
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;
      const body = transformOutgoing ? transformOutgoing(trimmed) : trimmed;

      // Patch the trailing (assistant) message in place.
      const patchLast = (
        patch: Partial<CopilotMessage> | ((m: CopilotMessage) => CopilotMessage),
      ) =>
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last?.role === "assistant") {
            next[next.length - 1] = typeof patch === "function" ? patch(last) : { ...last, ...patch };
          }
          return next;
        });

      try {
        const res = await fetch("/api/ai/copilot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: body, conversationId }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Request failed");
        }

        const reader = res.body?.getReader();
        const decoder = new TextDecoder();
        if (!reader) throw new Error("No response stream");

        let buffer = "";
        const citations: CopilotCitation[] = [];

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const json = line.slice(6).trim();
            if (!json) continue;

            try {
              const ev = JSON.parse(json);
              switch (ev.type) {
                case "text":
                  patchLast((l) => ({ ...l, content: l.content + ev.content }));
                  break;
                case "citation":
                  citations.push(ev as CopilotCitation);
                  break;
                case "memory":
                  patchLast({ memory: { priorTurns: ev.priorTurns, lastTopic: ev.lastTopic } });
                  break;
                case "reasoning":
                  patchLast({ reasoningSources: ev.sources, deepResearch: Boolean(ev.deepResearch) });
                  break;
                case "suggestions":
                  patchLast({ suggestions: ev.items });
                  break;
                case "conversation_id":
                  setConversationId(ev.id);
                  break;
                case "done":
                  patchLast({ citations, isStreaming: false });
                  break;
                case "error":
                  throw new Error(ev.message);
                default:
                  break;
              }
            } catch {
              // Skip malformed event lines.
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to get a response.");
        setMessages((prev) => {
          const next = [...prev];
          if (next[next.length - 1]?.isStreaming) next.pop();
          return next;
        });
      } finally {
        setStreaming(false);
      }
    },
    [streaming, conversationId, transformOutgoing],
  );

  const reset = useCallback(() => {
    setMessages([]);
    setConversationId(undefined);
    setError("");
  }, []);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { messages, streaming, conversationId, error, send, reset, stop, setError };
}
