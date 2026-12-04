import OpenAI from "openai";
import { z } from "zod";
import { getEnv } from "@/lib/env";

export const extractionSchema = z.object({
  documentType: z.string(),
  supplier: z.string(),
  commodity: z.string(),
  confidence: z.number().min(0).max(100),
  evidenceFields: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
      status: z.enum(["verified", "review", "missing"]),
    }),
  ),
  summary: z.string(),
  missingEvidence: z.array(z.string()),
  riskAlerts: z.array(z.string()),
});

export type ExtractionResult = z.infer<typeof extractionSchema>;
export type AiProvider = "openai" | "groq";
export type AiRoute = {
  provider: AiProvider;
  model: string;
};
export type RoutedExtraction = {
  extraction: ExtractionResult;
  route: AiRoute;
};

export const extractionPromptVersion = "eudr-extract-v6";
export const extractionModel = process.env.OPENAI_EXTRACTION_MODEL || "gpt-4.1-mini";
export const groqExtractionModel = process.env.GROQ_EXTRACTION_MODEL || "openai/gpt-oss-120b";
export const groqFastModel = process.env.GROQ_FAST_MODEL || "openai/gpt-oss-20b";
const aiProviderTimeoutMs = Number(process.env.AI_PROVIDER_TIMEOUT_MS || 45_000);
const aiProviderMaxRetries = Number(process.env.AI_PROVIDER_MAX_RETRIES || 1);

const extractionJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "documentType",
    "supplier",
    "commodity",
    "confidence",
    "evidenceFields",
    "summary",
    "missingEvidence",
    "riskAlerts",
  ],
  properties: {
    documentType: { type: "string" },
    supplier: { type: "string" },
    commodity: { type: "string" },
    confidence: { type: "number" },
    evidenceFields: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "value", "status"],
        properties: {
          label: { type: "string" },
          value: { type: "string" },
          status: {
            type: "string",
            enum: ["verified", "review", "missing"],
          },
        },
      },
    },
    summary: { type: "string" },
    missingEvidence: {
      type: "array",
      items: { type: "string" },
    },
    riskAlerts: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

const extractionSystemPrompt =
  "You are Terravyr's compliance evidence extractor. Extract only claims supported by the source text for EUDR, Scope 3, and regenerative agri-food audits. Mark unsupported fields as missing or review. Return strict JSON only.";

export class AiProviderError extends Error {
  statusCode = 503;
  providerStatus?: number;
  providerCode?: string;

  constructor(message: string, options?: { providerStatus?: number; providerCode?: string }) {
    super(message);
    this.name = "AiProviderError";
    this.providerStatus = options?.providerStatus;
    this.providerCode = options?.providerCode;
  }
}

export function toAiProviderError(error: unknown, feature = "AI provider") {
  const value = error as { status?: number; code?: string; type?: string; message?: string };
  const providerStatus = typeof value?.status === "number" ? value.status : undefined;
  const providerCode = value?.code || value?.type || "provider_error";
  const message =
    providerStatus === 429
      ? `${feature} is rate-limited or out of quota.`
      : `${feature} is currently unavailable.`;

  return new AiProviderError(message, { providerStatus, providerCode });
}

export function configuredAiProviders(): AiProvider[] {
  // Terravyr's intended AI provider is Groq. By default ONLY Groq is used, so an
  // inherited/stray OPENAI_API_KEY is never silently invoked. OpenAI is reached
  // solely when an operator explicitly opts in via AI_PROVIDER_ORDER (e.g. "groq,openai").
  const requested = (process.env.AI_PROVIDER_ORDER || "groq")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item): item is AiProvider => item === "openai" || item === "groq");

  return requested.length ? [...new Set(requested)] : ["groq"];
}

// Groq does NOT expose an embeddings endpoint (verified against the official
// Groq API reference, which lists only chat completions and audio transcription).
// Terravyr therefore treats OpenAI embeddings as a NON-default capability: semantic
// search uses Groq chat-rerank or the deterministic lexical fallback and never
// silently calls OpenAI. An operator may opt in EXPLICITLY (and additionally supply
// an OPENAI_API_KEY) when true vector embeddings are genuinely required.
export function openAiEmbeddingsOptedIn(): boolean {
  const flag = (getEnv("ENABLE_OPENAI_EMBEDDINGS") || "").trim().toLowerCase();
  return flag === "true" && Boolean(getEnv("OPENAI_API_KEY"));
}

export function routeLabel(route: AiRoute) {
  return `${route.provider}:${route.model}`;
}

export async function extractEvidence(text: string): Promise<RoutedExtraction> {
  const providers = configuredAiProviders();
  const failures: AiProviderError[] = [];

  for (const provider of providers) {
    if (provider === "openai" && getEnv("OPENAI_API_KEY")) {
      try {
        return await extractWithOpenAI(text);
      } catch (error) {
        failures.push(toAiProviderError(error, "OpenAI extraction"));
      }
    }

    if (provider === "groq" && getEnv("GROQ_API_KEY")) {
      try {
        return await extractWithGroq(text);
      } catch (error) {
        failures.push(toAiProviderError(error, "Groq extraction"));
      }
    }
  }

  if (!getEnv("GROQ_API_KEY") && !getEnv("OPENAI_API_KEY")) {
    throw new AiProviderError("AI extraction is not configured. Set GROQ_API_KEY (Terravyr's configured AI provider).", {
      providerCode: "missing_ai_provider",
    });
  }

  const last = failures.at(-1);
  throw new AiProviderError("All configured AI extraction providers are currently unavailable.", {
    providerStatus: last?.providerStatus,
    providerCode: last?.providerCode || "ai_failover_exhausted",
  });
}

async function extractWithOpenAI(text: string): Promise<RoutedExtraction> {
  const apiKey = getEnv("OPENAI_API_KEY");
  if (!apiKey) throw new AiProviderError("OPENAI_API_KEY is missing.", { providerCode: "missing_openai_key" });
  const client = new OpenAI({
    apiKey,
    timeout: aiProviderTimeoutMs,
    maxRetries: aiProviderMaxRetries,
  });

  let response;
  try {
    response = await client.responses.create({
      model: extractionModel,
      input: [
        {
          role: "system",
          content: extractionSystemPrompt,
        },
        {
          role: "user",
          content: `Evidence text:\n${text.slice(0, 12000)}`,
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "terravyr_extraction",
          schema: extractionJsonSchema,
          strict: true,
        },
      },
    });
  } catch (error) {
    throw toAiProviderError(error, "OpenAI extraction");
  }

  const parsed = JSON.parse(response.output_text);
  return {
    extraction: normalizeExtraction(parsed),
    route: { provider: "openai", model: extractionModel },
  };
}

async function extractWithGroq(text: string): Promise<RoutedExtraction> {
  const apiKey = getEnv("GROQ_API_KEY");
  if (!apiKey) throw new AiProviderError("GROQ_API_KEY is missing.", { providerCode: "missing_groq_key" });
  const client = new OpenAI({
    apiKey,
    baseURL: "https://api.groq.com/openai/v1",
    timeout: aiProviderTimeoutMs,
    maxRetries: aiProviderMaxRetries,
  });

  const response = await client.chat.completions.create({
    model: groqExtractionModel,
    messages: [
      {
        role: "system",
        content: extractionSystemPrompt,
      },
      {
        role: "user",
        content: `Evidence text:\n${text.slice(0, 12000)}`,
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "terravyr_extraction",
        schema: extractionJsonSchema,
        strict: true,
      },
    },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new AiProviderError("Groq extraction returned an empty response.", { providerCode: "empty_groq_response" });

  return {
    extraction: normalizeExtraction(JSON.parse(content)),
    route: { provider: "groq", model: groqExtractionModel },
  };
}

function normalizeExtraction(value: unknown): ExtractionResult {
  const parsed = extractionSchema.parse(value);
  const confidence =
    parsed.confidence > 0 && parsed.confidence <= 1
      ? Math.round(parsed.confidence * 100)
      : Math.round(parsed.confidence);

  return {
    ...parsed,
    confidence: Math.max(0, Math.min(100, confidence)),
  };
}
