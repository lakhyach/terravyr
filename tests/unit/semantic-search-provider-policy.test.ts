import { afterEach, afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Records every SDK construction and which API family was exercised, so we can PROVE
// the semantic-search route never touches OpenAI embeddings unless explicitly opted in.
const h = vi.hoisted(() => ({
  constructions: [] as Array<{ apiKey?: string; baseURL?: string }>,
  embeddingsCalls: [] as Array<{ model?: string; baseURL?: string }>,
  chatCalls: [] as Array<{ model?: string; baseURL?: string }>,
  // Content returned by Groq chat-rerank; overridden per test.
  rerankImpl: (async (): Promise<unknown> => ({
    choices: [{ message: { content: JSON.stringify({ results: [] }) } }],
  })) as () => Promise<unknown>,
  embedImpl: (async (): Promise<unknown> => ({ data: [] })) as () => Promise<unknown>,
}));

vi.mock("openai", () => ({
  default: class MockOpenAI {
    embeddings: { create: (input: { model?: string }) => Promise<unknown> };
    chat: { completions: { create: (input: { model?: string }) => Promise<unknown> } };
    constructor(opts: { apiKey?: string; baseURL?: string }) {
      h.constructions.push(opts);
      const baseURL = opts?.baseURL;
      this.embeddings = {
        create: async (input: { model?: string }) => {
          h.embeddingsCalls.push({ model: input?.model, baseURL });
          return h.embedImpl();
        },
      };
      this.chat = {
        completions: {
          create: async (input: { model?: string }) => {
            h.chatCalls.push({ model: input?.model, baseURL });
            return h.rerankImpl();
          },
        },
      };
    }
  },
}));

const DOCS = [
  { id: "d1", title: "Kodagu Coffee Lot", type: "Supplier Declaration", rawText: "deforestation-free post-2020 legality", confidence: 90 },
  { id: "d2", title: "Riau Palm Parcel", type: "Geolocation", rawText: "peatland palm oil consent", confidence: 70 },
];

vi.mock("@/lib/db", () => ({
  getPrisma: () => ({
    evidenceDocument: { findMany: async () => DOCS },
    usageEvent: { create: async () => ({}) },
  }),
}));

vi.mock("@/lib/session", () => ({
  requireUser: async () => ({ id: "u1", workspaceId: "ws1" }),
}));

vi.mock("@/lib/entitlements", () => {
  class EntitlementError extends Error {}
  return { assertEntitlement: async () => {}, EntitlementError };
});

import { POST } from "@/app/api/search/semantic/route";
import { openAiEmbeddingsOptedIn } from "@/lib/ai";

const POLICY_KEYS = ["GROQ_API_KEY", "OPENAI_API_KEY", "ENABLE_OPENAI_EMBEDDINGS"] as const;
const saved: Record<string, string | undefined> = {};
for (const key of POLICY_KEYS) saved[key] = process.env[key];

function reset() {
  for (const key of POLICY_KEYS) delete process.env[key];
  h.constructions.length = 0;
  h.embeddingsCalls.length = 0;
  h.chatCalls.length = 0;
  h.rerankImpl = async () => ({
    choices: [{ message: { content: JSON.stringify({ results: [{ documentId: "d1", score: 0.9 }] }) } }],
  });
  h.embedImpl = async () => ({
    data: [{ embedding: [1, 0] }, { embedding: [0.9, 0.1] }, { embedding: [0, 1] }],
  });
}

beforeEach(reset);
afterEach(reset);
afterAll(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function request(query: string) {
  return { json: async () => ({ query }) } as unknown as import("next/server").NextRequest;
}

describe("openAiEmbeddingsOptedIn — explicit opt-in gate", () => {
  it("is false by default even when OPENAI_API_KEY is present", () => {
    process.env.OPENAI_API_KEY = "openai-inert-key";
    delete process.env.ENABLE_OPENAI_EMBEDDINGS;
    expect(openAiEmbeddingsOptedIn()).toBe(false);
    process.env.ENABLE_OPENAI_EMBEDDINGS = "false";
    expect(openAiEmbeddingsOptedIn()).toBe(false);
  });

  it("is true only with ENABLE_OPENAI_EMBEDDINGS=true AND an OpenAI key", () => {
    process.env.ENABLE_OPENAI_EMBEDDINGS = "true";
    expect(openAiEmbeddingsOptedIn()).toBe(false); // still needs a key
    process.env.OPENAI_API_KEY = "openai-inert-key";
    expect(openAiEmbeddingsOptedIn()).toBe(true);
  });
});

describe("semantic search — provider policy (mocked network boundaries)", () => {
  it("uses Groq rerank and makes NO OpenAI embeddings call when both keys are present but opt-in is off", async () => {
    process.env.GROQ_API_KEY = "groq-inert-key";
    process.env.OPENAI_API_KEY = "openai-inert-key"; // present but must be ignored by default
    delete process.env.ENABLE_OPENAI_EMBEDDINGS;

    const res = await POST(request("deforestation legality"));
    const body = (await res.json()) as { embeddingMode: string; results: unknown[] };

    expect(body.embeddingMode).toBe("groq-rerank");
    expect(h.embeddingsCalls).toHaveLength(0); // no OpenAI embeddings whatsoever
    expect(h.chatCalls.every((c) => c.baseURL?.includes("api.groq.com"))).toBe(true);
  });

  it("falls back to deterministic lexical (no network) when Groq is unconfigured and opt-in is off", async () => {
    delete process.env.GROQ_API_KEY;
    process.env.OPENAI_API_KEY = "openai-inert-key";
    delete process.env.ENABLE_OPENAI_EMBEDDINGS;

    const res = await POST(request("deforestation legality"));
    const body = (await res.json()) as { embeddingMode: string };

    expect(body.embeddingMode).toBe("lexical-fallback");
    expect(h.embeddingsCalls).toHaveLength(0);
    expect(h.constructions).toHaveLength(0); // neither OpenAI nor Groq client is built
  });

  it("does NOT bypass the policy via OpenAI when Groq rerank fails and opt-in is off", async () => {
    process.env.GROQ_API_KEY = "groq-inert-key";
    process.env.OPENAI_API_KEY = "openai-inert-key";
    delete process.env.ENABLE_OPENAI_EMBEDDINGS;
    h.rerankImpl = async () => {
      throw new Error("groq unavailable");
    };

    const res = await POST(request("deforestation legality"));
    const body = (await res.json()) as { embeddingMode: string };

    // Honest deterministic fallback, NOT a silent OpenAI escalation.
    expect(body.embeddingMode).toBe("lexical-fallback");
    expect(h.embeddingsCalls).toHaveLength(0);
  });

  it("calls OpenAI embeddings only when the operator explicitly opts in (no Groq configured)", async () => {
    delete process.env.GROQ_API_KEY;
    process.env.OPENAI_API_KEY = "openai-inert-key";
    process.env.ENABLE_OPENAI_EMBEDDINGS = "true";

    const res = await POST(request("deforestation legality"));
    const body = (await res.json()) as { embeddingMode: string };

    expect(body.embeddingMode).toBe("openai-embeddings-opt-in");
    expect(h.embeddingsCalls).toHaveLength(1);
    // The opted-in OpenAI client has no Groq baseURL (real embeddings destination).
    expect(h.constructions.some((c) => !c.baseURL)).toBe(true);
  });
});
