import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";
import { AiProviderError, groqFastModel, openAiEmbeddingsOptedIn } from "@/lib/ai";
import { getPrisma } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { getEnv, InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { requireUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { query = "" } = await request.json();
    const text = String(query).trim();

    if (text.length < 3) {
      return jsonError("Search query must be at least 3 characters.", 422);
    }

    await assertEntitlement(user.workspaceId, "semantic_search");

    const prisma = getPrisma();
    const documents = await prisma.evidenceDocument.findMany({
      where: {
        workspaceId: user.workspaceId,
        OR: [{ rawText: { not: null } }, { title: { not: "" } }],
      },
      select: {
        id: true,
        title: true,
        type: true,
        rawText: true,
        confidence: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 25,
    });

    if (!documents.length) {
      return NextResponse.json({
        query: text,
        embeddingMode: "no-documents",
        results: [],
      });
    }

    const inputs = [
      text,
      ...documents.map((document) =>
        `${document.title}\n${document.type}\n${(document.rawText || "").slice(0, 3000)}`,
      ),
    ];
    const aiCredits = Math.max(1, Math.ceil(inputs.join("").length / 2000));

    const recordUsage = (metadata: { [key: string]: string | number | boolean }) =>
      prisma.usageEvent.create({
        data: {
          workspaceId: user.workspaceId,
          category: "ai_credit",
          units: aiCredits,
          metadata,
        },
      });

    // PRIMARY policy-compliant semantic path: Groq chat-rerank. Groq is Terravyr's
    // intended provider and supports chat completions, so relevance ranking stays on
    // Groq and never silently contacts OpenAI.
    if (getEnv("GROQ_API_KEY")) {
      await assertEntitlement(user.workspaceId, "ai_credit", aiCredits);
      try {
        const groqResults = await rerankWithGroq(text, documents);
        if (groqResults) {
          await recordUsage({
            model: process.env.GROQ_SEARCH_MODEL || groqFastModel,
            provider: "groq",
            feature: "semantic_search_rerank",
          });
          return NextResponse.json({
            query: text,
            embeddingMode: "groq-rerank",
            results: groqResults,
          });
        }
      } catch {
        // Groq rerank unavailable — fall through to the explicit opt-in / lexical path.
      }
    }

    // OpenAI embeddings run ONLY on explicit operator opt-in (ENABLE_OPENAI_EMBEDDINGS=true
    // plus an OPENAI_API_KEY). Groq offers no embeddings endpoint, so this is a deliberate,
    // non-default escalation rather than a silent fallback.
    if (openAiEmbeddingsOptedIn()) {
      await assertEntitlement(user.workspaceId, "ai_credit", aiCredits);
      const model = process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";
      try {
        const client = new OpenAI({ apiKey: getEnv("OPENAI_API_KEY") });
        const embeddings = await client.embeddings.create({
          model,
          input: inputs,
        });
        const [queryEmbedding, ...documentEmbeddings] = embeddings.data.map((item) => item.embedding);
        const results = documentEmbeddings
          .map((embedding, index) => ({
            item: `${documents[index].title} · ${documents[index].type}`,
            documentId: documents[index].id,
            score: cosine(queryEmbedding, embedding),
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);

        await recordUsage({
          model,
          provider: "openai",
          feature: "semantic_search_embeddings",
          optIn: true,
        });

        return NextResponse.json({
          query: text,
          embeddingMode: "openai-embeddings-opt-in",
          results,
        });
      } catch {
        // Opt-in embeddings failed — fall through to the deterministic lexical fallback.
      }
    }

    // Deterministic, no-network fallback, clearly labelled so it is never mistaken for a model response.
    return NextResponse.json({
      query: text,
      embeddingMode: "lexical-fallback",
      results: lexicalResults(text, documents),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    if (error instanceof AiProviderError) return jsonError(error.message, error.statusCode);
    console.error(error);
    return NextResponse.json({ error: "Semantic search failed." }, { status: 500 });
  }
}

type SearchDocument = {
  id: string;
  title: string;
  type: string;
  rawText: string | null;
  confidence: number;
};

function lexicalResults(query: string, documents: SearchDocument[]) {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length > 2);

  return documents
    .map((document) => {
      const haystack = `${document.title} ${document.type} ${document.rawText || ""}`.toLowerCase();
      const matches = terms.filter((term) => haystack.includes(term)).length;
      const score = terms.length ? matches / terms.length : 0;
      return {
        item: `${document.title} · ${document.type}`,
        documentId: document.id,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

async function rerankWithGroq(query: string, documents: SearchDocument[]) {
  const apiKey = getEnv("GROQ_API_KEY");
  if (!apiKey) return null;
  const client = new OpenAI({ apiKey, baseURL: "https://api.groq.com/openai/v1" });
  const response = await client.chat.completions.create({
    model: process.env.GROQ_SEARCH_MODEL || groqFastModel,
    messages: [
      {
        role: "system",
        content:
          "Rank evidence documents by relevance to the search query. Use only provided document snippets. Return strict JSON.",
      },
      {
        role: "user",
        content: JSON.stringify({
          query,
          documents: documents.map((document) => ({
            id: document.id,
            title: document.title,
            type: document.type,
            snippet: (document.rawText || "").slice(0, 900),
          })),
        }),
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "terravyr_search_results",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["results"],
          properties: {
            results: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["documentId", "score"],
                properties: {
                  documentId: { type: "string" },
                  score: { type: "number" },
                },
              },
            },
          },
        },
      },
    },
  });
  const content = response.choices[0]?.message.content;
  if (!content) return null;
  const parsed = z.object({
    results: z.array(z.object({ documentId: z.string(), score: z.number().min(0).max(1) })),
  }).parse(JSON.parse(content));
  return parsed.results
    .map((result) => {
      const document = documents.find((item) => item.id === result.documentId);
      if (!document) return null;
      return {
        item: `${document.title} · ${document.type}`,
        documentId: document.id,
        score: result.score,
      };
    })
    .filter((item): item is { item: string; documentId: string; score: number } => Boolean(item))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function cosine(a: number[], b: number[]) {
  let dot = 0;
  let aMag = 0;
  let bMag = 0;
  for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
    dot += a[index] * b[index];
    aMag += a[index] * a[index];
    bMag += b[index] * b[index];
  }

  return dot / (Math.sqrt(aMag) * Math.sqrt(bMag) || 1);
}
