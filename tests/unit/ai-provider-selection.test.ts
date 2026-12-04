import { afterEach, afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Records every `new OpenAI(...)` construction so we can PROVE which provider the
// app actually instantiates (and never contacts) — without any network I/O.
const h = vi.hoisted(() => ({
  constructions: [] as Array<{ apiKey?: string; baseURL?: string }>,
  responsesImpl: (async (): Promise<unknown> => ({})) as (input: unknown) => Promise<unknown>,
  chatImpl: (async (): Promise<unknown> => ({})) as (input: unknown) => Promise<unknown>,
}));

vi.mock("openai", () => ({
  default: class MockOpenAI {
    responses: { create: (input: unknown) => Promise<unknown> };
    chat: { completions: { create: (input: unknown) => Promise<unknown> } };
    constructor(opts: { apiKey?: string; baseURL?: string }) {
      h.constructions.push(opts);
      this.responses = { create: (input: unknown) => h.responsesImpl(input) };
      this.chat = { completions: { create: (input: unknown) => h.chatImpl(input) } };
    }
  },
}));

import { AiProviderError, configuredAiProviders, extractEvidence } from "../../lib/ai";

const VALID_EXTRACTION = {
  documentType: "Supplier Declaration",
  supplier: "Acme Coffee",
  commodity: "Coffee",
  confidence: 88,
  evidenceFields: [{ label: "Geolocation", value: "plot polygon", status: "verified" }],
  summary: "Grounded summary.",
  missingEvidence: [],
  riskAlerts: [],
};

const AI_ENV_KEYS = [
  "AI_PROVIDER_ORDER",
  "OPENAI_API_KEY",
  "GROQ_API_KEY",
  "GROQ_EXTRACTION_MODEL",
  "OPENAI_EXTRACTION_MODEL",
] as const;

const saved: Record<string, string | undefined> = {};
for (const key of AI_ENV_KEYS) saved[key] = process.env[key];

function resetEnv() {
  for (const key of AI_ENV_KEYS) delete process.env[key];
  h.constructions.length = 0;
  h.responsesImpl = async () => ({});
  h.chatImpl = async () => ({});
}

beforeEach(resetEnv);
afterEach(resetEnv);

afterAll(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function groqChatSuccess() {
  h.chatImpl = async () => ({ choices: [{ message: { content: JSON.stringify(VALID_EXTRACTION) } }] });
}

describe("configuredAiProviders — Groq is the intended provider", () => {
  it("defaults to Groq ONLY when AI_PROVIDER_ORDER is unset (no OpenAI)", () => {
    delete process.env.AI_PROVIDER_ORDER;
    expect(configuredAiProviders()).toEqual(["groq"]);
  });

  it("honours an explicit operator opt-in ordering", () => {
    process.env.AI_PROVIDER_ORDER = "groq,openai";
    expect(configuredAiProviders()).toEqual(["groq", "openai"]);
    process.env.AI_PROVIDER_ORDER = " openai , groq ";
    expect(configuredAiProviders()).toEqual(["openai", "groq"]);
  });

  it("de-duplicates and ignores unknown tokens, falling back to Groq", () => {
    process.env.AI_PROVIDER_ORDER = "groq,groq,bogus";
    expect(configuredAiProviders()).toEqual(["groq"]);
    process.env.AI_PROVIDER_ORDER = "not_a_provider";
    expect(configuredAiProviders()).toEqual(["groq"]);
  });
});

describe("extractEvidence — provider selection and failure handling", () => {
  it("does NOT silently use an inherited OpenAI key when the default Groq provider is unconfigured", async () => {
    // The Phase 5 concern: an accidentally inherited OPENAI_API_KEY must never be
    // reached. Order is default (groq only), only an OpenAI key is present.
    // (Inert, non-secret-shaped sentinel values — the logic only checks presence.)
    process.env.OPENAI_API_KEY = "openai-inherited-inert";
    delete process.env.GROQ_API_KEY;
    await expect(extractEvidence("some evidence text long enough")).rejects.toBeInstanceOf(AiProviderError);
    expect(h.constructions).toHaveLength(0); // neither OpenAI nor Groq client is built
  });

  it("routes through Groq (api.groq.com) using the configured Groq model when Groq is configured", async () => {
    process.env.GROQ_API_KEY = "groq-inert-key";
    groqChatSuccess();
    const { route } = await extractEvidence("some evidence text long enough");
    expect(route.provider).toBe("groq");
    expect(route.model).toBe(process.env.GROQ_EXTRACTION_MODEL || "openai/gpt-oss-120b");
    expect(h.constructions).toHaveLength(1);
    expect(h.constructions[0]?.baseURL).toContain("api.groq.com");
    expect(h.constructions[0]?.apiKey).toBe("groq-inert-key");
  });

  it("throws an honest 'not configured' error when no provider key is present", async () => {
    await expect(extractEvidence("some evidence text long enough")).rejects.toMatchObject({
      name: "AiProviderError",
      providerCode: "missing_ai_provider",
    });
    expect(h.constructions).toHaveLength(0);
  });

  it("surfaces an unavailable Groq (provider failure) instead of falling back to OpenAI", async () => {
    process.env.GROQ_API_KEY = "groq-inert-key";
    process.env.OPENAI_API_KEY = "openai-inherited-inert"; // present but must be ignored
    h.chatImpl = async () => {
      const err: { status: number; message: string } = { status: 503, message: "upstream down" };
      throw err;
    };
    await expect(extractEvidence("some evidence text long enough")).rejects.toMatchObject({
      name: "AiProviderError",
      providerCode: "provider_error",
    });
    // Only the Groq client was constructed; OpenAI was never touched.
    expect(h.constructions.every((c) => c.baseURL?.includes("api.groq.com"))).toBe(true);
  });

  it("handles a malformed model response without returning it as a real extraction", async () => {
    process.env.GROQ_API_KEY = "groq-inert-key";
    h.chatImpl = async () => ({ choices: [{ message: { content: "{not valid json" } }] });
    await expect(extractEvidence("some evidence text long enough")).rejects.toBeInstanceOf(AiProviderError);
  });

  it("uses OpenAI only when the operator explicitly opts in via AI_PROVIDER_ORDER", async () => {
    process.env.AI_PROVIDER_ORDER = "groq,openai";
    process.env.GROQ_API_KEY = "groq-inert-key";
    process.env.OPENAI_API_KEY = "openai-inert-key";
    h.chatImpl = async () => {
      const err: { status: number; message: string } = { status: 429, message: "rate limited" };
      throw err; // Groq unavailable → explicit opt-in should reach OpenAI
    };
    h.responsesImpl = async () => ({ output_text: JSON.stringify(VALID_EXTRACTION) });
    const { route } = await extractEvidence("some evidence text long enough");
    expect(route.provider).toBe("openai");
    expect(h.constructions.some((c) => !c.baseURL)).toBe(true); // OpenAI client (no groq baseURL)
  });
});
