"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Bot, X, Send, Loader2, ExternalLink, Sparkles, ChevronDown, RefreshCw } from "lucide-react";
import Link from "next/link";
import { formatAssistantText } from "@/lib/format-assistant";
import { useCopilotStream } from "./use-copilot-stream";

const SUGGESTED_QUERIES = [
  "Why is my compliance score low?",
  "Which suppliers are missing key documents?",
  "What should I focus on this week?",
  "Am I ready for a EUDR audit?",
  "Which plots have the highest deforestation risk?",
  "How many days until the EUDR deadline?",
];

export function CopilotPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const { messages, streaming, error, send: sendMessage, reset: clearConversation } = useCopilotStream();
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [isOpen, messages]);

  // Escape closes; restore focus to the trigger when the panel closes (Issue 5).
  useEffect(() => {
    if (!isOpen) return;
    const trigger = triggerRef.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); setIsOpen(false); }
      // Basic focus trap: keep Tab within the panel.
      if (e.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      trigger?.focus();
    };
  }, [isOpen]);

  const hasMessages = messages.length > 0;

  // Render via a portal to document.body so the fixed FAB + panel are positioned
  // against the viewport, never against a transformed/isolated ancestor (which
  // was pinning the button to the bottom-LEFT). Mount-gated to avoid SSR mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const ui = (
    <>
      {/* Floating trigger button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-green-950 px-4 py-3 text-xs font-black uppercase tracking-wider text-white shadow-xl transition-all hover:-translate-y-1 hover:shadow-2xl"
        aria-label="Open AI Compliance Copilot"
      >
        <Sparkles className="size-4" />
        <span className="hidden sm:inline">AI Copilot</span>
      </button>

      {/* Panel overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-end sm:items-start sm:justify-end sm:p-4" role="dialog" aria-modal="true" aria-label="AI Compliance Copilot">
          {/* Backdrop — click outside closes (dim on mobile, transparent on desktop) */}
          <div
            className="copilot-backdrop-enter absolute inset-0 bg-black/30 backdrop-blur-sm sm:bg-transparent sm:backdrop-blur-0"
            onClick={() => setIsOpen(false)}
          />

          {/* Panel */}
          <div ref={panelRef} className="copilot-panel-enter relative z-10 flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[85vh] sm:max-h-[750px] sm:w-[440px] sm:rounded-xl sm:border sm:border-zinc-200">
            {/* Header */}
            <div className="flex items-center justify-between bg-green-950 px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="flex size-8 items-center justify-center rounded-full bg-white/20">
                  <Bot className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-bold">AI Compliance Copilot</p>
                  <p className="text-[10px] text-green-100/60">EUDR readiness assistant</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {hasMessages && (
                  <button
                    type="button"
                    onClick={clearConversation}
                    className="rounded-full p-1.5 text-green-100/60 hover:bg-white/10 hover:text-white"
                    title="New conversation"
                  >
                    <RefreshCw className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-full p-1.5 text-green-100/60 hover:bg-white/10 hover:text-white"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4">
              {!hasMessages && (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-zinc-950">
                    Ask me anything about your EUDR compliance status.
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    I have full context on your workspace — suppliers, evidence, plots, and readiness.
                  </p>
                  <div className="mt-5 grid gap-2">
                    {SUGGESTED_QUERIES.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
                        className="flex items-center justify-between rounded-lg border border-zinc-100 bg-zinc-50 px-4 py-3 text-left text-xs font-medium text-zinc-700 transition hover:border-green-200 hover:bg-green-50 hover:text-green-900"
                      >
                        <span>{q}</span>
                        <ChevronDown className="size-3 shrink-0 -rotate-90 text-zinc-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`mb-4 ${msg.role === "user" ? "flex justify-end" : ""}`}
                >
                  {msg.role === "user" ? (
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-green-950 px-4 py-3 text-sm text-white">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="max-w-full">
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-green-100">
                          <Sparkles className="size-3 text-green-800" />
                        </div>
                        <div className="flex-1">
                          <div className="rounded-2xl rounded-tl-sm bg-zinc-50 px-4 py-3 text-sm leading-relaxed text-zinc-800">
                            {msg.content ? formatAssistantText(msg.content) : (msg.isStreaming && (
                              <span className="flex items-center gap-1.5 text-zinc-400">
                                <Loader2 className="size-3 animate-spin" />
                                Thinking…
                              </span>
                            ))}
                            {!msg.content && !msg.isStreaming && (
                              <span className="text-zinc-400">—</span>
                            )}
                          </div>
                          {msg.citations && msg.citations.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {msg.citations
                                .filter((c, idx, arr) => arr.findIndex((x) => x.entityType === c.entityType && x.entityId === c.entityId) === idx)
                                .map((c) => (
                                <Link
                                  key={`${c.entityType}-${c.entityId}`}
                                  href={c.url}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-green-100 bg-green-50 px-2.5 py-1 text-xs font-medium text-green-800 hover:bg-green-100"
                                >
                                  <ExternalLink className="size-3" />
                                  {c.entityName}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {error && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-100 bg-red-50 p-3 text-xs font-medium text-red-700">
                  <span>{error}</span>
                  {messages.some((m) => m.role === "user") && (
                    <button
                      type="button"
                      onClick={() => {
                        const lastUser = [...messages].reverse().find((m) => m.role === "user");
                        if (lastUser) sendMessage(lastUser.content);
                      }}
                      disabled={streaming}
                      className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-3 py-1 font-bold uppercase tracking-wider text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                    >
                      <RefreshCw className="size-3" /> Retry
                    </button>
                  )}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="border-t border-zinc-100 p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = input;
                  setInput("");
                  sendMessage(text);
                }}
                className="flex items-center gap-3"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about your compliance status…"
                  className="flex-1 rounded-full border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm outline-none focus:border-green-900 focus:bg-white"
                  disabled={streaming}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || streaming}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-green-950 text-white disabled:opacity-40"
                >
                  {streaming ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                </button>
              </form>
              <p className="mt-2 text-center text-[10px] text-zinc-400">
                Powered by Terravyr AI · Workspace data is private
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (!mounted) return null;
  return createPortal(ui, document.body);
}
