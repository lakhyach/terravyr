import { createHmac, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import dns from "node:dns/promises";
import { parse } from "dotenv";
import { Client as PgClient } from "pg";
import IORedis from "ioredis";
import OpenAI from "openai";
import Stripe from "stripe";
import sgMail from "@sendgrid/mail";
import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  if (process.argv[index].startsWith("--")) {
    args.set(process.argv[index].slice(2), process.argv[index + 1]?.startsWith("--") ? "true" : process.argv[index + 1] || "true");
  }
}

const envFile = String(args.get("file") || ".env.local");
const profile = String(args.get("profile") || (envFile.includes("production") ? "production" : "local"));
const timeoutMs = Number(args.get("timeout") || 12000);
let redactions = [];

function loadEnv(filePath) {
  if (filePath === "process.env") return process.env;
  if (!existsSync(filePath)) throw new Error(`${filePath} does not exist.`);
  return parse(readFileSync(filePath));
}

function withTimeout(promise, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs)),
  ]);
}

async function check(name, fn) {
  try {
    const detail = await fn();
    return { name, ok: true, detail: redact(detail) };
  } catch (error) {
    return { name, ok: false, detail: redact(error instanceof Error ? error.message : String(error)) };
  }
}

function required(env, key) {
  const value = env[key]?.trim();
  if (!value) throw new Error(`${key} is missing.`);
  return value;
}

function senderDomain(sender) {
  const match = sender.match(/<([^>]+)>$/) || sender.match(/^([^<>\s]+@[^<>\s]+)$/);
  return match?.[1]?.split("@")[1]?.toLowerCase();
}

function dmarcPolicy(records) {
  const record = records.map((entry) => entry.join("")).find((entry) => entry.toLowerCase().startsWith("v=dmarc1"));
  return record?.match(/;\s*p=([^;]+)/i)?.[1]?.toLowerCase() || null;
}

async function sendgridApi(apiKey, path) {
  const response = await withTimeout(fetch(`https://api.sendgrid.com${path}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }), `SendGrid ${path}`);
  if (!response.ok) throw new Error(`SendGrid ${path} returned ${response.status}.`);
  return response.json();
}

function matchesAuthenticatedDomain(authenticatedDomain, domain) {
  const authenticated = String(authenticatedDomain.domain || "").toLowerCase();
  return authenticated === domain || domain.endsWith(`.${authenticated}`) || authenticated.endsWith(`.${domain}`);
}

function domainHasValidDkim(authenticatedDomain) {
  if (authenticatedDomain.valid === true) return true;
  const dnsEntries = Object.values(authenticatedDomain.dns || {});
  const dkimEntries = dnsEntries.filter((entry) =>
    /dkim|domainkey/i.test([entry?.host, entry?.type, entry?.data].filter(Boolean).join(" ")),
  );
  return dkimEntries.length > 0 && dkimEntries.every((entry) => entry.valid === true);
}

function optionalInLocal(env, keys, label) {
  const missing = keys.filter((key) => !env[key]?.trim());
  if (!missing.length) return null;
  if (profile === "production") throw new Error(`${label} missing: ${missing.join(", ")}.`);
  return `${label} not configured in local profile; production validation will require it.`;
}

function redact(value) {
  let output = String(value);
  for (const secret of redactions) {
    output = output.split(secret).join("[redacted]");
    output = output.split(encodeURIComponent(secret)).join("[redacted]");
  }
  output = output.replace(/(redis|rediss|postgres|postgresql):\/\/[^@\s]+@/gi, "$1://[redacted]@");
  output = output.replace(/(sk|pk)_(test|live)_[A-Za-z0-9]+/g, "$1_$2_[redacted]");
  output = output.replace(/whsec_[A-Za-z0-9_]+/g, "whsec_[redacted]");
  output = output.replace(/SG\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "SG.[redacted]");
  return output;
}

async function main() {
  const env = args.has("from-process") ? process.env : loadEnv(envFile);
  redactions = Object.entries(env)
    .filter(([key, value]) => /(SECRET|KEY|TOKEN|URL|DSN|PASSWORD)/.test(key) && value && value.length > 8)
    .map(([, value]) => value);
  const results = [];

  results.push(await check("app_url_health", async () => {
    const appUrl = required(env, "APP_URL").replace(/\/$/, "");
    const response = await withTimeout(fetch(`${appUrl}/api/health`, { cache: "no-store" }), "APP_URL health check");
    if (!response.ok) throw new Error(`APP_URL health returned ${response.status}.`);
    return `${response.status} ${response.statusText}`;
  }));

  results.push(await check("postgres_connectivity", async () => {
    const connectionString = required(env, "DATABASE_URL");
    const ssl = /sslmode=(require|verify-full)/i.test(connectionString) ? { rejectUnauthorized: false } : undefined;
    const client = new PgClient({ connectionString, connectionTimeoutMillis: timeoutMs, ssl });
    await withTimeout(client.connect(), "Postgres connect");
    const result = await client.query(`
      SELECT COUNT(*)::int AS present
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('Workspace', 'User', 'EvidenceDocument', 'AiJob', 'WebhookDelivery', 'EmailLog', 'MarketingLead')
    `);
    await client.end();
    const present = Number(result.rows[0]?.present || 0);
    if (present !== 7) throw new Error(`Database reachable but required tables present: ${present}/7`);
    return "connected; required tables present";
  }));

  results.push(await check("redis_connectivity", async () => {
    if (!env.REDIS_URL?.trim()) return "disabled; PostgreSQL-backed rate limits and AI job processing are active";
    const redisUrl = env.REDIS_URL.trim();
    const parsed = new URL(redisUrl);
    if (!["redis:", "rediss:"].includes(parsed.protocol)) throw new Error("REDIS_URL must start with redis:// or rediss://.");
    const redis = new IORedis(redisUrl, {
      connectTimeout: timeoutMs,
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      lazyConnect: true,
    });
    redis.on("error", () => undefined);
    await withTimeout(redis.connect(), "Redis connect");
    const key = `terravyr:infra-check:${randomUUID()}`;
    await redis.set(key, "ok", "EX", 60);
    const value = await redis.get(key);
    await redis.del(key);
    await redis.quit();
    if (value !== "ok") throw new Error("Redis read-after-write failed.");
    return "connected; read/write ok";
  }));

  results.push(await check("openai_models", async () => {
    const selectedProviders = (env.AI_PROVIDER_ORDER || "groq").split(",").map((provider) => provider.trim());
    const openAiRequired = selectedProviders.includes("openai") || env.ENABLE_OPENAI_EMBEDDINGS === "true";
    if (!openAiRequired) return "OpenAI is not selected; skipped (Groq-only mode).";

    const client = new OpenAI({ apiKey: required(env, "OPENAI_API_KEY") });
    const models = [
      env.OPENAI_EXTRACTION_MODEL || "gpt-4.1-mini",
      env.OPENAI_STREAM_MODEL || env.OPENAI_EXTRACTION_MODEL || "gpt-4.1-mini",
      env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
    ];
    for (const model of [...new Set(models)]) {
      await withTimeout(client.models.retrieve(model), `OpenAI model ${model}`);
    }
    return `model access ok: ${[...new Set(models)].join(", ")}`;
  }));

  results.push(await check("groq_failover_models", async () => {
    if (!env.GROQ_API_KEY?.trim()) {
      if (profile === "production" && env.AI_PROVIDER_ORDER?.includes("groq")) {
        throw new Error("AI_PROVIDER_ORDER includes groq but GROQ_API_KEY is missing.");
      }
      return "Groq failover not configured; set GROQ_API_KEY to enable provider fallback.";
    }
    const client = new OpenAI({
      apiKey: env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
    });
    const models = [
      env.GROQ_EXTRACTION_MODEL || "openai/gpt-oss-120b",
      env.GROQ_STREAM_MODEL || env.GROQ_FAST_MODEL || "openai/gpt-oss-20b",
      env.GROQ_SEARCH_MODEL || env.GROQ_FAST_MODEL || "openai/gpt-oss-20b",
    ];
    const available = await withTimeout(client.models.list(), "Groq model list");
    const ids = new Set(available.data.map((model) => model.id));
    for (const model of [...new Set(models)]) {
      if (!ids.has(model)) throw new Error(`Groq model ${model} is not available to this API key.`);
    }
    return `model access ok: ${[...new Set(models)].join(", ")}`;
  }));

  results.push(await check("stripe_prices_and_webhook", async () => {
    const stripe = new Stripe(required(env, "STRIPE_SECRET_KEY"), { apiVersion: "2026-04-22.dahlia" });
    const mode = env.STRIPE_SECRET_KEY.startsWith("sk_live_") ? "live" : "test";
    if (profile === "production" && mode !== "live") throw new Error("Production Stripe key is not live mode.");
    const priceIds = ["STRIPE_PRICE_STARTER_MONTHLY", "STRIPE_PRICE_GROWTH_MONTHLY", "STRIPE_PRICE_SCALE_MONTHLY"];
    for (const key of priceIds) {
      const price = await withTimeout(stripe.prices.retrieve(required(env, key)), `Stripe price ${key}`);
      if (!price.active) throw new Error(`${key} is not active.`);
      if (price.type !== "recurring") throw new Error(`${key} is not a recurring price.`);
    }
    const payload = JSON.stringify({ id: "evt_infra_check", object: "event", type: "checkout.session.completed" });
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret: required(env, "STRIPE_WEBHOOK_SECRET") });
    stripe.webhooks.constructEvent(payload, header, env.STRIPE_WEBHOOK_SECRET);
    return `Stripe ${mode}; prices reachable; webhook signature verified`;
  }));

  results.push(await check("razorpay_plans_and_webhook_secret", async () => {
    const keys = [
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
      "RAZORPAY_PLAN_STARTER_MONTHLY",
      "RAZORPAY_PLAN_GROWTH_MONTHLY",
      "RAZORPAY_PLAN_SCALE_MONTHLY",
    ];
    const localSkip = optionalInLocal(env, keys, "Razorpay billing");
    if (localSkip) return localSkip;
    const keyId = required(env, "RAZORPAY_KEY_ID");
    if (profile === "production" && keyId.startsWith("rzp_test_")) throw new Error("Production Razorpay key is not live mode.");
    const authorization = `Basic ${Buffer.from(`${keyId}:${required(env, "RAZORPAY_KEY_SECRET")}`).toString("base64")}`;
    for (const key of ["RAZORPAY_PLAN_STARTER_MONTHLY", "RAZORPAY_PLAN_GROWTH_MONTHLY", "RAZORPAY_PLAN_SCALE_MONTHLY"]) {
      const planId = required(env, key);
      const response = await withTimeout(fetch(`https://api.razorpay.com/v1/plans/${planId}`, {
        headers: { Authorization: authorization },
      }), `Razorpay plan ${key}`);
      if (!response.ok) throw new Error(`${key} returned ${response.status}.`);
      const plan = await response.json();
      if (plan.item?.active === false) throw new Error(`${key} item is inactive.`);
    }
    const payload = JSON.stringify({ event: "infra.validation", created_at: Math.floor(Date.now() / 1000) });
    const signature = createHmac("sha256", required(env, "RAZORPAY_WEBHOOK_SECRET")).update(payload).digest("hex");
    if (!signature || signature.length !== 64) throw new Error("Razorpay webhook HMAC generation failed.");
    return "plans reachable; webhook HMAC generation verified";
  }));

  results.push(await check("paypal_plans_and_webhook", async () => {
    const keys = [
      "PAYPAL_ENV",
      "PAYPAL_CLIENT_ID",
      "PAYPAL_CLIENT_SECRET",
      "PAYPAL_WEBHOOK_ID",
      "PAYPAL_PLAN_STARTER_MONTHLY",
      "PAYPAL_PLAN_GROWTH_MONTHLY",
      "PAYPAL_PLAN_SCALE_MONTHLY",
    ];
    const localSkip = optionalInLocal(env, keys, "PayPal billing");
    if (localSkip) return localSkip;
    const mode = required(env, "PAYPAL_ENV") === "live" ? "live" : "sandbox";
    if (profile === "production" && mode !== "live") throw new Error("Production PAYPAL_ENV is not live.");
    const baseUrl = mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const tokenResponse = await withTimeout(fetch(`${baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${required(env, "PAYPAL_CLIENT_ID")}:${required(env, "PAYPAL_CLIENT_SECRET")}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    }), "PayPal token");
    if (!tokenResponse.ok) throw new Error(`PayPal token returned ${tokenResponse.status}.`);
    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) throw new Error("PayPal token response did not include access_token.");
    for (const key of ["PAYPAL_PLAN_STARTER_MONTHLY", "PAYPAL_PLAN_GROWTH_MONTHLY", "PAYPAL_PLAN_SCALE_MONTHLY"]) {
      const response = await withTimeout(fetch(`${baseUrl}/v1/billing/plans/${required(env, key)}`, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }), `PayPal plan ${key}`);
      if (!response.ok) throw new Error(`${key} returned ${response.status}.`);
      const plan = await response.json();
      if (profile === "production" && plan.status !== "ACTIVE") throw new Error(`${key} is not ACTIVE.`);
    }
    const webhookResponse = await withTimeout(fetch(`${baseUrl}/v1/notifications/webhooks/${required(env, "PAYPAL_WEBHOOK_ID")}`, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    }), "PayPal webhook");
    if (!webhookResponse.ok) throw new Error(`PayPal webhook returned ${webhookResponse.status}.`);
    return `PayPal ${mode}; plans and webhook reachable`;
  }));

  results.push(await check("s3_bucket_access", async () => {
    const client = new S3Client({
      region: required(env, "S3_REGION"),
      endpoint: env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(env.S3_ENDPOINT),
      credentials: {
        accessKeyId: required(env, "S3_ACCESS_KEY_ID"),
        secretAccessKey: required(env, "S3_SECRET_ACCESS_KEY"),
      },
    });
    await withTimeout(client.send(new HeadBucketCommand({ Bucket: required(env, "S3_BUCKET") })), "S3 HeadBucket");
    return "bucket reachable";
  }));

  results.push(await check("sendgrid_account_and_dns", async () => {
    const apiKey = required(env, "SENDGRID_API_KEY");
    sgMail.setApiKey(apiKey);
    const response = await withTimeout(fetch("https://api.sendgrid.com/v3/user/account", {
      headers: { Authorization: `Bearer ${apiKey}` },
    }), "SendGrid account");
    if (!response.ok) throw new Error(`SendGrid account check returned ${response.status}.`);
    const sender = required(env, "SMTP_FROM");
    const domain = senderDomain(sender);
    if (!domain) throw new Error("SMTP_FROM does not contain an email domain.");
    const txt = await dns.resolveTxt(domain).catch(() => []);
    const dmarc = await dns.resolveTxt(`_dmarc.${domain}`).catch(() => []);
    const hasSpf = txt.some((record) => record.join("").toLowerCase().startsWith("v=spf1"));
    const policy = dmarcPolicy(dmarc);
    const hasDmarc = Boolean(policy);
    if (!hasSpf || !hasDmarc) throw new Error(`Email DNS incomplete for ${domain}: SPF=${hasSpf}, DMARC=${hasDmarc}.`);
    if (profile === "production" && policy === "none") throw new Error(`Production DMARC policy for ${domain} must be quarantine or reject.`);

    const authenticatedDomains = env.SENDGRID_DOMAIN_ID
      ? [await sendgridApi(apiKey, `/v3/whitelabel/domains/${encodeURIComponent(env.SENDGRID_DOMAIN_ID)}`)]
      : await sendgridApi(apiKey, "/v3/whitelabel/domains?limit=200");
    const authenticatedDomain = authenticatedDomains.find((entry) => matchesAuthenticatedDomain(entry, domain));

    if (!authenticatedDomain) {
      throw new Error(`No SendGrid authenticated domain found for ${domain}; publish the generated DKIM CNAME records.`);
    }
    if (!domainHasValidDkim(authenticatedDomain)) {
      throw new Error(`SendGrid DKIM/domain authentication is not valid for ${domain}.`);
    }

    return `SendGrid account reachable; SPF present; DMARC p=${policy}; DKIM/domain authentication valid for ${domain}`;
  }));

  results.push(await check("sentry_ingestion", async () => {
    const dsn = new URL(required(env, "SENTRY_DSN"));
    const publicKey = dsn.username;
    const projectId = dsn.pathname.split("/").filter(Boolean).pop();
    if (!publicKey || !projectId) throw new Error("SENTRY_DSN is missing public key or project id.");
    const eventId = randomUUID().replaceAll("-", "");
    const envelope = [
      JSON.stringify({ sent_at: new Date().toISOString() }),
      JSON.stringify({ type: "event" }),
      JSON.stringify({
        event_id: eventId,
        timestamp: new Date().toISOString(),
        level: "info",
        platform: "javascript",
        message: `Terravyr ${profile} infrastructure validation event`,
        tags: { source: "scripts/check-integrations.mjs", profile },
      }),
    ].join("\n");
    const response = await withTimeout(fetch(`${dsn.protocol}//${dsn.host}/api/${projectId}/envelope/?sentry_key=${publicKey}&sentry_version=7&sentry_client=terravyr-infra-check/1.0`, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body: envelope,
    }), "Sentry envelope");
    if (!response.ok) throw new Error(`Sentry ingestion returned ${response.status}.`);
    return `event accepted: ${eventId}`;
  }));

  results.push(await check("posthog_capture", async () => {
    const host = required(env, "POSTHOG_HOST").replace(/\/$/, "");
    const response = await withTimeout(fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: required(env, "POSTHOG_API_KEY"),
        event: "infra_validation",
        distinct_id: `terravyr-${profile}-infra-check`,
        properties: { profile, source: "scripts/check-integrations.mjs", checkedAt: new Date().toISOString() },
      }),
    }), "PostHog capture");
    if (!response.ok) throw new Error(`PostHog capture returned ${response.status}.`);
    return "event accepted";
  }));

  console.log(`Integration check: ${envFile} (${profile})`);
  for (const result of results) {
    console.log(`${result.ok ? "PASS" : "FAIL"} ${result.name}: ${result.detail}`);
  }

  if (results.some((result) => !result.ok)) process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
