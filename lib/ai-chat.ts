/**
 * Unified AI chat client with per-workload model routing + provider failover.
 *
 * Priority (Phase 6): Groq (intended provider) → (caller-supplied deterministic fallback).
 * OpenAI is used only when an operator explicitly opts in via AI_PROVIDER_ORDER;
 * it is never a silent fallback. Per-workload model routing (Phase 3) picks the
 * best Groq model per task:
 *   - reasoning/long-context workloads (copilot, briefing, evidence, supplier)
 *     → gpt-oss-120b (GROQ_EXTRACTION_MODEL)
 *   - fast classification (risk) → gpt-oss-20b (GROQ_FAST_MODEL)
 *
 * Reuses the provider primitives from lib/ai.ts (AiProviderError, ordering, etc.)
 * so there is a single AI provider abstraction — no duplicate logic.
 */

import OpenAI from "openai";
import { getEnv } from "@/lib/env";
import {
  AiProviderError,
  configuredAiProviders,
  toAiProviderError,
  type AiProvider,
  type AiRoute,
} from "@/lib/ai";

export type AiWorkload = "copilot" | "briefing" | "risk" | "evidence" | "supplier";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type ChatResult = { content: string; route: AiRoute };

const TIMEOUT_MS = Number(process.env.AI_PROVIDER_TIMEOUT_MS || 45_000);
const MAX_RETRIES = Number(process.env.AI_PROVIDER_MAX_RETRIES || 1);

const OPENAI_CHAT_MODEL = process.env.OPENAI_STREAM_MODEL || process.env.OPENAI_EXTRACTION_MODEL || "gpt-4.1-mini";
const OPENAI_STRUCT_MODEL = process.env.OPENAI_EXTRACTION_MODEL || "gpt-4.1-mini";
const GROQ_120B = process.env.GROQ_EXTRACTION_MODEL || "openai/gpt-oss-120b";
const GROQ_20B = process.env.GROQ_FAST_MODEL || "openai/gpt-oss-20b";

/** Best model per workload per provider (Phase 3 routing). */
const WORKLOAD_MODELS: Record<AiWorkload, { openai: string; groq: string; temperature: number; maxTokens: number }> = {
  // Reasoning, compliance analysis, enterprise recommendations, long context.
  copilot: { openai: OPENAI_CHAT_MODEL, groq: GROQ_120B, temperature: 0.4, maxTokens: 1000 },
  // Summarization, structured output, reliability.
  briefing: { openai: OPENAI_STRUCT_MODEL, groq: GROQ_120B, temperature: 0.3, maxTokens: 1600 },
  // Classification, consistency, speed → smaller/faster model.
  risk: { openai: OPENAI_STRUCT_MODEL, groq: GROQ_20B, temperature: 0.2, maxTokens: 700 },
  // Extraction, evaluation, recommendations.
  evidence: { openai: OPENAI_STRUCT_MODEL, groq: GROQ_120B, temperature: 0.2, maxTokens: 1200 },
  // Ranking, reasoning, explanation.
  supplier: { openai: OPENAI_STRUCT_MODEL, groq: GROQ_120B, temperature: 0.3, maxTokens: 1200 },
};

function clientFor(provider: AiProvider): OpenAI | null {
  if (provider === "openai") {
    const key = getEnv("OPENAI_API_KEY");
    if (!key) return null;
    return new OpenAI({ apiKey: key, timeout: TIMEOUT_MS, maxRetries: MAX_RETRIES });
  }
  const key = getEnv("GROQ_API_KEY");
  if (!key) return null;
  return new OpenAI({ apiKey: key, baseURL: "https://api.groq.com/openai/v1", timeout: TIMEOUT_MS, maxRetries: MAX_RETRIES });
}

function modelFor(workload: AiWorkload, provider: AiProvider): string {
  const cfg = WORKLOAD_MODELS[workload];
  return provider === "openai" ? cfg.openai : cfg.groq;
}

/** True when at least one LLM provider is configured. */
export function isLlmConfigured(): boolean {
  return Boolean(getEnv("OPENAI_API_KEY") || getEnv("GROQ_API_KEY"));
}

/**
 * Non-streaming completion with Groq-first provider selection (OpenAI only if explicitly ordered).
 * Throws AiProviderError if every configured provider fails (caller should then
 * use a deterministic fallback).
 */
export async function chatWithFailover(
  workload: AiWorkload,
  messages: ChatMessage[],
  opts?: { json?: boolean },
): Promise<ChatResult> {
  const cfg = WORKLOAD_MODELS[workload];
  const failures: AiProviderError[] = [];

  for (const provider of configuredAiProviders()) {
    const client = clientFor(provider);
    if (!client) continue;
    const model = modelFor(workload, provider);
    try {
      const res = await client.chat.completions.create({
        model,
        messages,
        temperature: cfg.temperature,
        max_tokens: cfg.maxTokens,
        ...(opts?.json ? { response_format: { type: "json_object" } } : {}),
      });
      const content = res.choices[0]?.message?.content ?? "";
      if (!content.trim()) throw new AiProviderError("Empty AI response.", { providerCode: "empty_response" });
      return { content, route: { provider, model } };
    } catch (error) {
      failures.push(toAiProviderError(error, `${provider} ${workload}`));
    }
  }

  throw new AiProviderError("All configured AI providers are unavailable.", {
    providerCode: "ai_failover_exhausted",
    providerStatus: failures.at(-1)?.providerStatus,
  });
}

/**
 * Streaming completion with Groq-first provider selection (OpenAI only if explicitly ordered).
 * Invokes `onToken` for each delta. Returns the route used, or `null` if every
 * provider failed BEFORE emitting any token (so the caller can stream a
 * deterministic fallback instead). If a provider fails mid-stream after emitting,
 * the partial output stands and that route is returned (no double-streaming).
 */
export async function streamChatWithFailover(
  workload: AiWorkload,
  messages: ChatMessage[],
  onToken: (token: string) => void,
): Promise<AiRoute | null> {
  const cfg = WORKLOAD_MODELS[workload];

  for (const provider of configuredAiProviders()) {
    const client = clientFor(provider);
    if (!client) continue;
    const model = modelFor(workload, provider);
    let emitted = false;
    try {
      const stream = await client.chat.completions.create({
        model,
        messages,
        temperature: cfg.temperature,
        max_tokens: cfg.maxTokens,
        stream: true,
      });
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) {
          emitted = true;
          onToken(delta);
        }
      }
      if (emitted) return { provider, model };
      // Empty stream → try the next provider.
    } catch {
      if (emitted) return { provider, model }; // partial output already delivered
      // Nothing emitted yet → fail over to the next provider.
    }
  }

  return null; // every provider failed before emitting
}
