import { NextRequest } from "next/server";
import OpenAI from "openai";
import {
  AiProviderError,
  configuredAiProviders,
  extractionModel,
  extractionPromptVersion,
  groqFastModel,
  toAiProviderError,
} from "@/lib/ai";
import { assertEntitlement, EntitlementError, meterUsage } from "@/lib/entitlements";
import { getEnv } from "@/lib/env";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const session = await requireUser();
    await enforceRateLimit(`ai:stream:${session.workspaceId}`, 15, 60);
    const { text = "" } = await request.json();
    const input = String(text);

    if (input.trim().length < 12) {
      return Response.json({ error: "Provide at least a few sentences of supplier evidence." }, { status: 422 });
    }

    const aiCredits = Math.max(1, Math.ceil(input.length / 2000));
    await assertEntitlement(session.workspaceId, "ai_credit", aiCredits);

    const system =
      "Stream concise audit validation notes for Terravyr. Reference only evidence present in the supplied text. Include missing evidence and reviewer guardrails. Do not invent facts.";
    const user = `Prompt version: ${extractionPromptVersion}\nEvidence:\n${input.slice(0, 8000)}`;
    const providers = configuredAiProviders();
    const failures: AiProviderError[] = [];
    let aiStream: AsyncIterable<Record<string, unknown>> | null = null;
    let streamMode: "responses" | "chat" = "responses";

    for (const provider of providers) {
      if (provider === "openai" && getEnv("OPENAI_API_KEY")) {
        try {
          const client = new OpenAI({ apiKey: getEnv("OPENAI_API_KEY") });
          aiStream = await client.responses.create({
            model: process.env.OPENAI_STREAM_MODEL || extractionModel,
            stream: true,
            input: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }) as AsyncIterable<Record<string, unknown>>;
          streamMode = "responses";
          break;
        } catch (error) {
          failures.push(toAiProviderError(error, "OpenAI streaming validation"));
        }
      }

      if (provider === "groq" && getEnv("GROQ_API_KEY")) {
        try {
          const client = new OpenAI({ apiKey: getEnv("GROQ_API_KEY"), baseURL: "https://api.groq.com/openai/v1" });
          aiStream = await client.chat.completions.create({
            model: process.env.GROQ_STREAM_MODEL || groqFastModel,
            stream: true,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }) as AsyncIterable<Record<string, unknown>>;
          streamMode = "chat";
          break;
        } catch (error) {
          failures.push(toAiProviderError(error, "Groq streaming validation"));
        }
      }
    }

    if (!aiStream) {
      const last = failures.at(-1);
      throw new AiProviderError("All configured AI streaming providers are currently unavailable.", {
        providerStatus: last?.providerStatus,
        providerCode: last?.providerCode || "ai_stream_failover_exhausted",
      });
    }

    await meterUsage(session.workspaceId, "ai_credit", aiCredits, {
      feature: "streaming_validation",
      promptVersion: extractionPromptVersion,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of aiStream) {
            if (streamMode === "responses" && event.type === "response.output_text.delta" && typeof event.delta === "string") {
              controller.enqueue(encoder.encode(event.delta));
            } else if (streamMode === "chat") {
              const content = (event.choices as Array<{ delta?: { content?: string } }> | undefined)?.[0]?.delta?.content;
              if (content) controller.enqueue(encoder.encode(content));
            }
          }
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    if (error instanceof RateLimitError) return Response.json({ error: "Too many streaming requests." }, { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } });
    if (error instanceof EntitlementError) {
      return Response.json(
        {
          error: error.message,
          details: {
            code: error.code,
            feature: error.details.feature,
            plan: error.details.plan,
            usage: error.details.usage,
            limit: error.details.limit,
            upgradeHint: error.details.upgradeHint,
          },
        },
        { status: error.statusCode },
      );
    }

    if (error instanceof AiProviderError) {
      return Response.json(
        {
          error: error.message,
          providerCode: error.providerCode,
          providerStatus: error.providerStatus,
        },
        { status: 503 },
      );
    }

    console.error(error);
    return Response.json({ error: "Streaming validation failed." }, { status: 500 });
  }
}
