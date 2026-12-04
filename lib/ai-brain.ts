/**
 * AIBrain — the single intelligence orchestration layer (V11 Phase 2).
 *
 * Every conversational AI feature flows through here. The Brain owns:
 *   - context assembly (workspace + unified insights)
 *   - workspace/supplier/evidence/risk/forecast grounding (via workspace-insights)
 *   - conversational memory (history) + follow-up resolution
 *   - model routing + OpenAI→Groq→deterministic failover (via ai-chat)
 *   - citations
 *
 * Routes/components must NOT assemble AI context independently — they call the
 * Brain. No duplicate logic: the Brain composes the existing engines.
 */

import type { WorkspaceData } from "@/lib/workspace-data";
import {
  assembleCopilotContext,
  buildCopilotSystemPrompt,
  buildInsightsBriefing,
  buildDeterministicCopilotAnswer,
  parseCitations,
  type CopilotCitation,
} from "@/lib/ai-copilot";
import { buildWorkspaceInsights, type WorkspaceInsights } from "@/lib/workspace-insights";
import { streamChatWithFailover, type ChatMessage } from "@/lib/ai-chat";
import { buildKnowledgeGraph, type KnowledgeGraph } from "@/lib/knowledge-graph";
import {
  isDeepResearchQuery,
  runDeepResearch,
  renderResearchAnswer,
  summarizeReasoningSources,
  buildFollowUpSuggestions,
} from "@/lib/ai-agents";
import type { AiRoute } from "@/lib/ai";

export type BrainTurn = { role: "user" | "assistant"; content: string };

export type BrainRequest = {
  data: WorkspaceData;
  message: string;
  history?: BrainTurn[];
  /** Optional pre-built insights (avoids recompute when the caller already has them). */
  insights?: WorkspaceInsights;
};

export type BrainResult = {
  text: string;
  route: AiRoute | null;
  usedFallback: boolean;
  citations: CopilotCitation[];
  /** High-level intelligence systems consulted (Phase 3 reasoning layer). */
  reasoningSources: string[];
  /** Grounded follow-up questions from the live workspace state (Phase 3 investigation layer). */
  suggestions: string[];
  /** Whether the multi-step deep-research path was used. */
  usedDeepResearch: boolean;
};

const MAX_HISTORY = 10;

/**
 * Build the grounded system prompt for a conversational turn: workspace context +
 * the deterministic insight briefing (exact figures the model must use) + the
 * knowledge-graph relationship summary, so the model can answer relational and
 * multi-step questions strictly from real data.
 */
export function buildBrainSystemPrompt(data: WorkspaceData, insights: WorkspaceInsights, graph: KnowledgeGraph): string {
  const context = assembleCopilotContext(data);
  const style = `RESPONSE STYLE — you are a calm, expert intelligence analyst speaking directly to a busy executive (think ChatGPT / Claude quality):
- Lead with the answer in the first sentence. Then give the supporting evidence, then the single most useful next step.
- Write in natural, flowing prose. Keep it concise — a few short paragraphs, not a wall of text or a long bulleted report.
- Do NOT use report scaffolding or internal headers like "Current limitation", "What you can do next", "Why it helps", "Where you stand", or numbered "step" breakdowns of your own reasoning.
- Never describe your process, the engines you used, or that you are an AI/system. Never say data is "temporarily unavailable". If something genuinely can't be answered yet, say so plainly in one sentence and explain what would unlock it.
- Use a bullet list ONLY when literally listing items (e.g. a few prioritized actions), never to structure the whole answer.
- Resolve follow-up references ("it", "that supplier", "which one") from earlier turns. Never invent figures — use only the numbers above. Cite suppliers with [Name](supplier:ID).`;
  return `${buildCopilotSystemPrompt(context)}\n\n${buildInsightsBriefing(insights)}\n\n${graph.toContextSummary()}\n\n${style}`;
}

/**
 * Run one conversational Copilot turn through the Brain, streaming tokens via
 * `onToken`. Falls over OpenAI → Groq → deterministic (memory-aware) so a grounded
 * answer is ALWAYS produced. Returns the full text, route, and parsed citations.
 */
export async function runCopilotBrain(req: BrainRequest, onToken: (token: string) => void): Promise<BrainResult> {
  const insights = req.insights ?? buildWorkspaceInsights(req.data);
  const graph = buildKnowledgeGraph(req.data, insights);
  const history = (req.history ?? []).slice(-MAX_HISTORY);
  const systemPrompt = buildBrainSystemPrompt(req.data, insights, graph);

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: req.message },
  ];

  let text = "";
  const route = await streamChatWithFailover("copilot", messages, (delta) => {
    text += delta;
    onToken(delta);
  });

  const usedDeepResearch = isDeepResearchQuery(req.message);

  let usedFallback = false;
  if (route === null || !text.trim()) {
    // Deterministic, memory-aware fallback — grounded in the insight layer.
    // Complex "why/how/fastest/biggest" questions get the multi-step deep-research
    // treatment (agents + knowledge-graph correlation); everything else uses the
    // intent-routed answerer.
    text = usedDeepResearch
      ? renderResearchAnswer(runDeepResearch(req.message, insights, graph))
      : buildDeterministicCopilotAnswer(req.message, insights, history);
    onToken(text);
    usedFallback = true;
  }

  const { citations } = parseCitations(text);
  const reasoningSources = summarizeReasoningSources(insights, req.message, usedDeepResearch);
  const suggestions = buildFollowUpSuggestions(insights, graph);
  return { text, route, usedFallback, citations, reasoningSources, suggestions, usedDeepResearch };
}
