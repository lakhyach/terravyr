import { NextRequest, NextResponse } from "next/server";
import { entitlementJson, jsonError } from "@/lib/http";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { runCopilotBrain, type BrainTurn } from "@/lib/ai-brain";
import { getPrisma } from "@/lib/db";
import { assertEntitlement, EntitlementError, meterUsage } from "@/lib/entitlements";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    await enforceRateLimit(`copilot:${user.workspaceId}`, 20, 60);

    const body = await request.json().catch(() => ({}));
    const message = String(body.message || "").trim();
    const conversationId: string | undefined = body.conversationId;

    if (!message || message.length < 2) {
      return jsonError("Message is required.", 422);
    }
    if (message.length > 2000) {
      return jsonError("Message is too long (max 2000 characters).", 422);
    }

    await assertEntitlement(user.workspaceId, "ai_credit", 5);

    const data = await getWorkspaceData(user.workspaceId);

    // Load conversation memory (last turns) for follow-up understanding.
    const prisma = getPrisma();
    let history: BrainTurn[] = [];
    if (conversationId) {
      const conv = await prisma.copilotConversation.findFirst({
        where: { id: conversationId, workspaceId: user.workspaceId, userId: user.id },
      });
      if (conv && Array.isArray(conv.messages)) {
        const msgs = conv.messages as Array<{ role: string; content: string }>;
        history = msgs.slice(-10).map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
      }
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (obj: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
        try {
          // Surface conversation memory to the client (Phase 4): show that the
          // assistant is carrying prior context into this turn.
          if (history.length > 0) {
            const lastUser = [...history].reverse().find((m) => m.role === "user");
            send({
              type: "memory",
              priorTurns: history.length,
              lastTopic: lastUser ? lastUser.content.replace(/^\[\w+ mode\]\s*/, "").slice(0, 80) : null,
            });
          }

          // All orchestration (context, grounding, memory, routing, failover,
          // deterministic fallback) lives in the AIBrain.
          const result = await runCopilotBrain({ data, message, history }, (delta) => send({ type: "text", content: delta }));
          await meterUsage(user.workspaceId, "ai_credit", result.route ? 5 : 1, {
            source: "copilot",
            feature: "copilot",
            model: result.route ? `${result.route.provider}:${result.route.model}` : "deterministic",
          });

          if (result.usedFallback) send({ type: "fallback", mode: "deterministic" });
          for (const citation of result.citations) send({ type: "citation", ...citation });
          // Reasoning sources (which intelligence engines were consulted) +
          // grounded follow-up investigations — all derived from real workspace data.
          if (result.reasoningSources.length) send({ type: "reasoning", sources: result.reasoningSources, deepResearch: result.usedDeepResearch });
          if (result.suggestions.length) send({ type: "suggestions", items: result.suggestions });

          // Persist conversation memory (non-critical).
          try {
            const cleanMessage = message.replace(/^\[\w+ mode\]\s*/, "");
            const summary = cleanMessage.slice(0, 120);
            const newMessages = [
              ...history,
              { role: "user", content: message, timestamp: new Date().toISOString() },
              { role: "assistant", content: result.text, timestamp: new Date().toISOString() },
            ];
            if (conversationId) {
              await prisma.copilotConversation.updateMany({
                where: { id: conversationId, workspaceId: user.workspaceId },
                data: { messages: newMessages, summary, updatedAt: new Date() },
              });
            } else {
              const conv = await prisma.copilotConversation.create({
                data: { workspaceId: user.workspaceId, userId: user.id, messages: newMessages, summary },
              });
              send({ type: "conversation_id", id: conv.id });
            }
          } catch {
            // persistence failure must not break the response
          }

          send({ type: "done" });
        } catch {
          send({ type: "error", message: "Copilot is temporarily unavailable. Please retry." });
        } finally {
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return jsonError("Too many requests. Try again in a moment.", 429);
    }
    if (error instanceof EntitlementError) return entitlementJson(error);
    return jsonError("Copilot request failed.", 500);
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");

    const prisma = getPrisma();

    if (conversationId) {
      const conv = await prisma.copilotConversation.findFirst({
        where: { id: conversationId, workspaceId: user.workspaceId, userId: user.id },
      });
      if (!conv) return jsonError("Conversation not found.", 404);
      return NextResponse.json({ conversation: conv });
    }

    // Return recent conversations
    const conversations = await prisma.copilotConversation.findMany({
      where: { workspaceId: user.workspaceId, userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: { id: true, summary: true, updatedAt: true, createdAt: true },
    });

    return NextResponse.json({ conversations });
  } catch {
    return jsonError("Failed to load conversations.", 500);
  }
}
