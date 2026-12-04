"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, Send, Loader2, ExternalLink, Sparkles, Gauge, ShieldCheck, Users, FileSearch, AlertTriangle, Briefcase, Network, History, Search, Layers, ChevronDown, ArrowUpRight, RefreshCw } from "lucide-react";
import { formatAssistantText } from "@/lib/format-assistant";
import { useCopilotStream } from "./use-copilot-stream";

/**
 * Renders a formatted assistant answer as readable prose: paragraphs separated by
 * blank lines, with consecutive bullet (•) or numbered lines grouped into lists.
 * Makes long answers effortless to scan (V20 Phase 1).
 */
function AssistantProse({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) { blocks.push(<p key={`p${blocks.length}`} className="mb-3 last:mb-0">{para.join(" ")}</p>); para = []; }
  };
  const flushList = () => {
    if (list.length) {
      const items = list.map((t, i) => <li key={i} className="leading-relaxed">{t}</li>);
      blocks.push(listType === "ol"
        ? <ol key={`l${blocks.length}`} className="mb-3 ml-1 list-inside list-decimal space-y-1 last:mb-0 marker:text-zinc-400">{items}</ol>
        : <ul key={`l${blocks.length}`} className="mb-3 space-y-1.5 last:mb-0">{items}</ul>);
      list = []; listType = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    const bullet = line.match(/^•\s+(.*)/);
    const numbered = line.match(/^\d+\.\s+(.*)/);
    if (bullet) {
      flushPara();
      if (listType === "ol") flushList();
      listType = "ul"; list.push(bullet[1]);
    } else if (numbered) {
      flushPara();
      if (listType === "ul") flushList();
      listType = "ol"; list.push(numbered[1]);
    } else {
      flushList(); para.push(line);
    }
  }
  flushPara(); flushList();

  // Custom bullet glyph for ul items.
  return (
    <div className="[&_ul>li]:relative [&_ul>li]:pl-4 [&_ul>li]:before:absolute [&_ul>li]:before:left-0 [&_ul>li]:before:text-green-600 [&_ul>li]:before:content-['•']">
      {blocks}
    </div>
  );
}

type Mode = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  blurb: string;
  prompts: string[];
};

const MODES: Mode[] = [
  { id: "Executive", label: "Executive", icon: Gauge, blurb: "Overall health, biggest risks & opportunities, strategy.", prompts: ["What's my overall workspace health?", "What are my biggest risks right now?", "What are my biggest opportunities?", "What strategic moves should I prioritize this quarter?"] },
  { id: "Compliance", label: "Compliance", icon: ShieldCheck, blurb: "Compliance blockers, DDS readiness, audit readiness.", prompts: ["What's blocking my EUDR compliance?", "Am I ready to submit DDS?", "Am I audit-ready today?", "What's my fastest path to 80% readiness?"] },
  { id: "Supplier", label: "Supplier", icon: Users, blurb: "Supplier weaknesses, risk, and recommendations.", prompts: ["Which suppliers are weakest?", "Which suppliers create the most risk?", "What should I do about my high-risk suppliers?", "Which suppliers are closest to DDS-ready?"] },
  { id: "Evidence", label: "Evidence", icon: FileSearch, blurb: "Evidence quality, gaps, expiry, improvements.", prompts: ["What's my evidence quality?", "What evidence is missing or weak?", "What evidence is expiring soon?", "How do I improve my evidence score fastest?"] },
  { id: "Risk", label: "Risk", icon: AlertTriangle, blurb: "Current and forecast risks, mitigation plans.", prompts: ["What are my current top risks?", "What happens to my risk if I do nothing?", "What's my mitigation plan?", "Which risk factors affect the most suppliers?"] },
  { id: "Board", label: "Board", icon: Briefcase, blurb: "Board & investor summaries, executive recommendations.", prompts: ["Give me a board-level summary.", "Give me an investor-level summary.", "What are your executive recommendations?", "Will we meet the EUDR deadline?"] },
];

export function CopilotConsole() {
  const [mode, setMode] = useState<Mode>(MODES[0]);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [input, setInput] = useState("");
  const transformOutgoing = useCallback((text: string) => `[${mode.id} mode] ${text}`, [mode.id]);
  const { messages, streaming, conversationId, error, send } = useCopilotStream({ transformOutgoing });
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // Investigation history — the trail of questions asked this session (Phase 5).
  const userQuestions = messages
    .filter((m) => m.role === "user")
    .map((m) => m.content.replace(/^\[\w+ mode\]\s*/, ""));

  // Latest reasoning sources — surfaced in the sidebar as workspace awareness.
  const lastReasoning = [...messages].reverse().find((m) => m.role === "assistant" && m.reasoningSources && m.reasoningSources.length > 0);
  const memoryActive = Boolean(conversationId);

  return (
    <div className="grid h-[calc(100vh-9rem)] min-h-[600px] grid-cols-1 gap-5 lg:grid-cols-[248px_1fr]">
      {/* ── Left intelligence sidebar ─────────────────────────────────── */}
      <aside className="hidden min-h-0 flex-col gap-4 overflow-y-auto pr-1 lg:flex">
        {/* Session: memory + workspace awareness */}
        <div className="rounded-xl border border-zinc-200/70 bg-white/70 p-3">
          <p className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">This session</p>
          <div className="flex items-center gap-2 text-xs">
            <span className={`flex size-2 rounded-full ${memoryActive ? "bg-emerald-500" : "bg-zinc-300"}`} />
            <span className="font-medium text-zinc-700">{memoryActive ? "Memory active" : "New conversation"}</span>
          </div>
          {lastReasoning?.reasoningSources && (
            <div className="mt-3">
              <p className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {lastReasoning.deepResearch ? <Layers className="size-3" /> : <Network className="size-3" />}
                {lastReasoning.deepResearch ? "Deep research" : "Engines consulted"}
              </p>
              <div className="flex flex-wrap gap-1">
                {lastReasoning.reasoningSources.map((s) => (
                  <span key={s} className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500">{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Investigation history */}
        {userQuestions.length > 0 && (
          <div className="min-h-0 rounded-xl border border-zinc-200/70 bg-white/70 p-3">
            <p className="mb-2 inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
              <History className="size-3" /> Investigation history
            </p>
            <ol className="grid gap-1">
              {userQuestions.map((q, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => send(q)}
                    disabled={streaming}
                    className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-50"
                  >
                    <span className="mt-0.5 text-[10px] font-bold text-zinc-300">{i + 1}</span>
                    <span className="line-clamp-2">{q}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </aside>

      {/* ── Main conversation ─────────────────────────────────────────── */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-zinc-200/70 bg-white/80 shadow-sm backdrop-blur">
        <div className="flex items-center gap-3 border-b border-zinc-100 px-6 py-3.5">
          <div className="flex size-8 items-center justify-center rounded-full bg-green-950 text-white"><Bot className="size-4" /></div>
          <div className="flex-1">
            <p className="text-sm font-bold text-zinc-900">Terravyr Copilot · {mode.label} mode</p>
            <p className="text-[11px] text-zinc-500">Grounded in your live workspace intelligence — every answer cites real facts.</p>
          </div>
          {memoryActive && (
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 sm:inline-flex">
              <History className="size-3" /> Memory active
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-linear-to-br from-green-800 to-green-950 text-white shadow-lg"><Sparkles className="size-6" /></div>
              <p className="mt-5 text-xl font-semibold tracking-tight text-zinc-900">Ask your workspace anything</p>
              <p className="mt-1.5 max-w-md text-sm text-zinc-500">{mode.label} mode · grounded in readiness, risk, forecast, supplier and evidence intelligence.</p>
              <div className="mt-7 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
                {mode.prompts.map((q) => (
                  <button key={q} type="button" onClick={() => send(q)} className="copilot-chip flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-left text-sm font-medium text-zinc-700 hover:border-green-300 hover:bg-green-50 hover:text-green-900">
                    {q}
                    <ArrowUpRight className="size-3.5 shrink-0 text-zinc-300" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`copilot-msg-in mb-6 ${m.role === "user" ? "flex justify-end" : ""}`}>
              {m.role === "user" ? (
                <div className="max-w-[80%] rounded-2xl rounded-br-md bg-green-950 px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm">{m.content.replace(/^\[\w+ mode\]\s*/, "")}</div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-green-800 to-green-950 text-white shadow-sm"><Sparkles className="size-3.5" /></div>
                  <div className="min-w-0 flex-1">
                    {m.memory && m.memory.priorTurns > 0 && (
                      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-500">
                        <History className="size-3" />
                        Continuing from {m.memory.priorTurns} earlier message{m.memory.priorTurns === 1 ? "" : "s"}
                        {m.memory.lastTopic && <span className="text-zinc-400">· “{m.memory.lastTopic}”</span>}
                      </div>
                    )}
                    <div className="text-[15px] leading-7 text-zinc-800">
                      {m.content
                        ? <AssistantProse text={formatAssistantText(m.content)} />
                        : (m.isStreaming && (
                            <span className="inline-flex items-center gap-2 text-zinc-400">
                              <span className="flex items-center gap-1">
                                <span className="copilot-think-dot" />
                                <span className="copilot-think-dot" />
                                <span className="copilot-think-dot" />
                              </span>
                              Analysing your workspace…
                            </span>
                          ))}
                    </div>
                    {m.citations && m.citations.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {m.citations
                          .filter((c, idx, arr) => arr.findIndex((x) => x.entityType === c.entityType && x.entityId === c.entityId) === idx)
                          .map((c) => (
                          <Link key={`${c.entityType}-${c.entityId}`} href={c.url} className="copilot-chip inline-flex items-center gap-1.5 rounded-full border border-green-200/70 bg-green-50 px-3 py-1 text-xs font-medium text-green-800 hover:border-green-300 hover:bg-green-100">
                            <ExternalLink className="size-3" /> {c.entityName}
                          </Link>
                        ))}
                      </div>
                    )}
                    {m.reasoningSources && m.reasoningSources.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          {m.deepResearch ? <Layers className="size-3" /> : <Network className="size-3" />}
                          {m.deepResearch ? "Deep research · consulted" : "Consulted"}
                        </span>
                        {m.reasoningSources.map((s, si) => (
                          <span key={`${s}-${si}`} className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500">{s}</span>
                        ))}
                      </div>
                    )}
                    {m.suggestions && m.suggestions.length > 0 && !m.isStreaming && (
                      <div className="mt-4">
                        <p className="mb-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Search className="size-3" /> Continue investigating
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {m.suggestions.map((q, qi) => (
                            <button
                              key={`${q}-${qi}`}
                              type="button"
                              onClick={() => send(q)}
                              disabled={streaming}
                              className="copilot-chip group inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:border-green-300 hover:bg-green-50 hover:text-green-900 disabled:opacity-50"
                            >
                              {q}
                              <ArrowUpRight className="size-3 text-zinc-300 transition-colors group-hover:text-green-600" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          {error && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-100 bg-red-50 p-3 text-xs font-medium text-red-700">
              <span>{error}</span>
              {userQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={() => send(userQuestions[userQuestions.length - 1])}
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
        </div>

        {/* ChatGPT-style composer */}
        <div className="border-t border-zinc-100 px-4 py-4 sm:px-6">
          <form onSubmit={(e) => { e.preventDefault(); const text = input; setInput(""); send(text); }} className="mx-auto max-w-3xl">
            <div className="flex items-end gap-2 rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm focus-within:border-green-700">
              {/* Mode picker (ChatGPT-style, lives in the composer) */}
              <div className="relative mb-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setModeMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-600 transition hover:bg-zinc-200"
                  aria-haspopup="listbox"
                  aria-expanded={modeMenuOpen}
                >
                  <mode.icon className="size-3.5" /> {mode.label}
                  <ChevronDown className="size-3" />
                </button>
                {modeMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setModeMenuOpen(false)} />
                    <div className="absolute bottom-full left-0 z-20 mb-2 w-52 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-xl" role="listbox">
                      {MODES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          role="option"
                          aria-selected={mode.id === m.id}
                          onClick={() => { setMode(m); setModeMenuOpen(false); }}
                          className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition hover:bg-zinc-50 ${mode.id === m.id ? "text-green-800" : "text-zinc-700"}`}
                        >
                          <m.icon className={`size-4 shrink-0 ${mode.id === m.id ? "text-green-700" : "text-zinc-400"}`} />
                          <span className="flex-1 font-medium">{m.label}</span>
                          {mode.id === m.id && <span className="size-1.5 rounded-full bg-green-600" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); const text = input; setInput(""); send(text); } }}
                placeholder={`Ask a ${mode.label.toLowerCase()} question…`}
                rows={1}
                className="max-h-40 flex-1 resize-none bg-transparent px-1 py-1.5 text-sm outline-none"
                disabled={streaming}
              />
              <button type="submit" disabled={!input.trim() || streaming} className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-green-950 text-white disabled:opacity-40">
                {streaming ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              </button>
            </div>
            <p className="mt-2 text-center text-[10px] text-zinc-400">
              The more specific your question, the deeper the analysis · Enter to send, Shift+Enter for a new line
            </p>
          </form>
        </div>
      </section>
    </div>
  );
}
