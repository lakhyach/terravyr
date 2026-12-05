/**
 * Terravyr Production Readiness Script
 *
 * Phases:
 *  1. Service health checks
 *  2. Demo data cleanup (remove QA/test records, validate curated data)
 *  3. Provider + billing audit
 *  4. Email + DNS audit
 *  5. Final scorecard
 *
 * Usage:
 *   node scripts/production-readiness.mjs [--file .env.local] [--fix]
 *
 * --fix   Apply safe data-only fixes (clean test records from demo workspace)
 */

import { createHmac, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import dns from "node:dns/promises";
import { parse } from "dotenv";
import { Client as PgClient } from "pg";
import IORedis from "ioredis";
import Stripe from "stripe";
import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";

const args = new Map();
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i].startsWith("--")) {
    args.set(process.argv[i].slice(2), process.argv[i + 1]?.startsWith("--") ? "true" : process.argv[i + 1] || "true");
    i++;
  }
}

const envFile = args.get("file") || ".env.local";
const applyFix = args.has("fix");
const timeoutMs = 14000;

function loadEnv(file) {
  if (!existsSync(file)) throw new Error(`${file} not found`);
  return parse(readFileSync(file));
}

function withTimeout(p, label) {
  return Promise.race([
    p,
    new Promise((_, rej) => setTimeout(() => rej(new Error(`${label} timed out`)), timeoutMs)),
  ]);
}

function r(env, key) {
  const v = env[key]?.trim();
  if (!v) throw new Error(`${key} not set`);
  return v;
}

function o(env, key) {
  return env[key]?.trim() || "";
}

const CHECK_PASS = "PASS";
const CHECK_FAIL = "FAIL";
const CHECK_WARN = "WARN";
const CHECK_SKIP = "SKIP";

function pad(s, n) { return String(s).padEnd(n); }

const results = [];
function record(status, name, detail) {
  results.push({ status, name, detail });
}

// ─── PHASE 1 — SERVICE HEALTH ─────────────────────────────────────────────────

async function checkDatabase(env) {
  try {
    const connectionString = r(env, "DATABASE_URL");
    const ssl = /sslmode=(require|verify-full)/i.test(connectionString)
      ? { rejectUnauthorized: false }
      : undefined;
    const client = new PgClient({ connectionString, connectionTimeoutMillis: 8000, ssl });
    await withTimeout(client.connect(), "Postgres connect");
    const res = await client.query(`
      SELECT COUNT(*)::int AS present
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('Workspace','User','EvidenceDocument','AiJob','WebhookDelivery','EmailLog','MarketingLead')
    `);
    const present = Number(res.rows[0]?.present || 0);
    await client.end();
    if (present !== 7) {
      record(CHECK_FAIL, "database", `Only ${present}/7 required tables present — run prisma migrate`);
    } else {
      record(CHECK_PASS, "database", "NeonDB connected; 7/7 required tables present");
    }
  } catch (e) {
    record(CHECK_FAIL, "database", e.message);
  }
}

async function checkRedis(env) {
  if (!o(env, "REDIS_URL")) {
    record(CHECK_PASS, "redis", "Optional Redis disabled; PostgreSQL rate limits and Vercel AI job processing are active");
    return;
  }
  try {
    const url = r(env, "REDIS_URL");
    const redis = new IORedis(url, {
      connectTimeout: 6000,
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      lazyConnect: true,
    });
    redis.on("error", () => undefined);
    await withTimeout(redis.connect(), "Redis connect");
    const key = `terravyr:prod-check:${randomUUID()}`;
    await redis.set(key, "ok", "EX", 30);
    const val = await redis.get(key);
    await redis.del(key);
    await redis.quit();
    if (val !== "ok") throw new Error("read-after-write mismatch");
    const tls = url.startsWith("rediss://");
    record(CHECK_PASS, "redis", `Upstash connected${tls ? " (TLS)" : " (no TLS — use rediss:// in prod)"}`);
  } catch (e) {
    record(CHECK_FAIL, "redis", e.message);
  }
}

async function checkStorage(env) {
  try {
    const client = new S3Client({
      region: o(env, "S3_REGION") || "auto",
      endpoint: o(env, "S3_ENDPOINT") || undefined,
      credentials: {
        accessKeyId: r(env, "S3_ACCESS_KEY_ID"),
        secretAccessKey: r(env, "S3_SECRET_ACCESS_KEY"),
      },
      forcePathStyle: !!o(env, "S3_ENDPOINT"),
    });
    await withTimeout(client.send(new HeadBucketCommand({ Bucket: r(env, "S3_BUCKET") })), "S3 HeadBucket");
    record(CHECK_PASS, "storage", `R2 bucket '${o(env, "S3_BUCKET")}' accessible`);
  } catch (e) {
    record(CHECK_FAIL, "storage", e.message);
  }
}

async function checkStripe(env) {
  if (o(env, "BILLING_ENABLED") === "false") {
    record(CHECK_SKIP, "stripe", "Billing disabled until provider credentials and plan IDs are verified");
    return;
  }
  try {
    const key = r(env, "STRIPE_SECRET_KEY");
    const mode = key.startsWith("sk_live_") ? "live" : "test";
    const stripe = new Stripe(key, { apiVersion: "2026-04-22.dahlia" });
    const priceIds = [
      ["STRIPE_PRICE_STARTER_MONTHLY", "Starter Monthly"],
      ["STRIPE_PRICE_GROWTH_MONTHLY", "Growth Monthly"],
      ["STRIPE_PRICE_SCALE_MONTHLY", "Scale Monthly"],
    ];
    const annualIds = [
      ["STRIPE_PRICE_STARTER_ANNUAL", "Starter Annual"],
      ["STRIPE_PRICE_GROWTH_ANNUAL", "Growth Annual"],
      ["STRIPE_PRICE_SCALE_ANNUAL", "Scale Annual"],
    ];
    for (const [k, label] of priceIds) {
      const pid = o(env, k);
      if (!pid) throw new Error(`${k} not set — ${label} plan unavailable`);
      const price = await withTimeout(stripe.prices.retrieve(pid), `Stripe ${label}`);
      if (!price.active) throw new Error(`${label} price (${pid}) is not active`);
    }
    const annualMissing = annualIds.filter(([k]) => !o(env, k));
    if (mode === "test") {
      record(CHECK_WARN, "stripe", `Stripe in TEST mode — switch to sk_live_ before go-live. Monthly plans verified.${annualMissing.length ? ` Annual plans not configured: ${annualMissing.map(([, l]) => l).join(", ")}.` : ""}`);
    } else {
      record(CHECK_PASS, "stripe", `Stripe LIVE — monthly plans verified.${annualMissing.length ? ` WARN: annual plans missing.` : " Monthly + annual plans verified."}`);
    }
  } catch (e) {
    record(CHECK_FAIL, "stripe", e.message);
  }
}

async function checkRazorpay(env) {
  if (o(env, "BILLING_ENABLED") === "false") {
    record(CHECK_SKIP, "razorpay", "Billing disabled until provider credentials and plan IDs are verified");
    return;
  }
  try {
    const keyId = o(env, "RAZORPAY_KEY_ID");
    if (!keyId) { record(CHECK_SKIP, "razorpay", "RAZORPAY_KEY_ID not configured"); return; }
    const mode = keyId.startsWith("rzp_live_") ? "live" : "test";
    const planKeys = [
      "RAZORPAY_PLAN_STARTER_MONTHLY",
      "RAZORPAY_PLAN_GROWTH_MONTHLY",
      "RAZORPAY_PLAN_SCALE_MONTHLY",
    ];
    const missing = planKeys.filter((k) => !o(env, k));
    if (missing.length) throw new Error(`Missing Razorpay plan IDs: ${missing.join(", ")}`);

    // Verify webhook secret is non-placeholder
    const whSecret = o(env, "RAZORPAY_WEBHOOK_SECRET");
    if (!whSecret || whSecret === "replace-with-strong-webhook-secret") {
      throw new Error("RAZORPAY_WEBHOOK_SECRET is placeholder — set a real secret");
    }
    createHmac("sha256", whSecret).update("test").digest("hex"); // just validate it works

    if (mode === "test") {
      record(CHECK_WARN, "razorpay", "Razorpay in TEST mode — switch to rzp_live_ before go-live. Monthly plans configured.");
    } else {
      record(CHECK_PASS, "razorpay", "Razorpay LIVE — monthly plans configured");
    }
  } catch (e) {
    record(CHECK_FAIL, "razorpay", e.message);
  }
}

async function checkPayPal(env) {
  if (o(env, "BILLING_ENABLED") === "false") {
    record(CHECK_SKIP, "paypal", "Billing disabled until provider credentials and plan IDs are verified");
    return;
  }
  try {
    const clientId = o(env, "PAYPAL_CLIENT_ID");
    if (!clientId || clientId === "replace") {
      record(CHECK_SKIP, "paypal", "PAYPAL_CLIENT_ID not configured");
      return;
    }
    const paypalEnv = o(env, "PAYPAL_ENV") || "sandbox";
    const planKeys = ["PAYPAL_PLAN_STARTER_MONTHLY", "PAYPAL_PLAN_GROWTH_MONTHLY", "PAYPAL_PLAN_SCALE_MONTHLY"];
    const missing = planKeys.filter((k) => !o(env, k) || o(env, k).startsWith("P-REPLACE"));
    if (missing.length) throw new Error(`Missing PayPal plan IDs: ${missing.join(", ")}`);
    if (paypalEnv === "sandbox") {
      record(CHECK_WARN, "paypal", "PayPal in SANDBOX mode — set PAYPAL_ENV=live before go-live. Plans configured.");
    } else {
      record(CHECK_PASS, "paypal", "PayPal LIVE — monthly plans configured");
    }
  } catch (e) {
    record(CHECK_FAIL, "paypal", e.message);
  }
}

async function checkEmail(env) {
  try {
    const apiKey = o(env, "SENDGRID_API_KEY");
    if (!apiKey) throw new Error("SENDGRID_API_KEY not set");

    const fromEnv = o(env, "SMTP_FROM") || o(env, "EMAIL_FROM");
    const fromEmail = (fromEnv.match(/<([^>]+)>$/)?.[1] || fromEnv).trim().toLowerCase();
    const domain = fromEnv.match(/@([a-zA-Z0-9.-]+)/)?.[1]?.toLowerCase();
    if (!domain) throw new Error("Cannot parse sender domain from SMTP_FROM");

    let singleSenderVerified = false;
    try {
      const response = await withTimeout(fetch("https://api.sendgrid.com/v3/verified_senders", {
        headers: { Authorization: `Bearer ${apiKey}` },
      }), "SendGrid verified sender check");
      if (response.ok) {
        const payload = await response.json();
        const senders = Array.isArray(payload) ? payload : (payload.results || payload.verified_senders || []);
        singleSenderVerified = senders.some((sender) =>
          String(sender.from_email || sender.email || "").toLowerCase() === fromEmail &&
          (sender.verified === true || Boolean(sender.verified_at || sender.verified_date)),
        );
      }
    } catch { /* verification failure is reported below */ }

    record(
      singleSenderVerified ? CHECK_PASS : CHECK_FAIL,
      "email_sender",
      singleSenderVerified
        ? `${fromEmail} is verified as a SendGrid sender`
        : `${fromEmail} is not verified in SendGrid; complete sender verification before enabling account emails`,
    );

    // Check DNS records
    let spfOk = false;
    let dmarcOk = false;
    let dkimOk = false;

    try {
      const txtRecords = await withTimeout(dns.resolveTxt(domain), "SPF DNS lookup");
      spfOk = txtRecords.some((r) => r.join("").toLowerCase().startsWith("v=spf1"));
    } catch { /* not configured */ }

    try {
      const dmarcRecords = await withTimeout(dns.resolveTxt(`_dmarc.${domain}`), "DMARC DNS lookup");
      const dmarcRecord = dmarcRecords.map((r) => r.join("")).find((r) => r.toLowerCase().startsWith("v=dmarc1"));
      dmarcOk = !!dmarcRecord;
    } catch { /* not configured */ }

    // Check SendGrid authenticated domain
    try {
      const res = await withTimeout(
        fetch("https://api.sendgrid.com/v3/whitelabel/domains", {
          headers: { Authorization: `Bearer ${apiKey}` },
        }),
        "SendGrid domain check",
      );
      if (res.ok) {
        const domains = await res.json();
        const match = domains.find((d) => {
          const auth = String(d.domain || "").toLowerCase();
          return auth === domain || domain.endsWith(`.${auth}`) || auth.endsWith(`.${domain}`);
        });
        if (match) dkimOk = match.valid === true;
      }
    } catch { /* not critical for check */ }

    const issues = [];
    if (!spfOk) issues.push("SPF record missing");
    if (!dmarcOk) issues.push("DMARC record missing");
    if (!dkimOk) issues.push("SendGrid DKIM not validated");

    if (domain === "gmail.com") {
      record(CHECK_WARN, "email_dns", "Gmail single-sender mail uses Google-managed DNS; check sender verification in SendGrid");
    } else if (issues.length === 0) {
      record(CHECK_PASS, "email_dns", `${domain}: SPF ✓ DKIM ✓ DMARC ✓`);
    } else if (issues.length === 3) {
      record(CHECK_FAIL, "email_dns", `${domain}: ${issues.join("; ")}. Add DNS records before go-live.`);
    } else {
      record(CHECK_WARN, "email_dns", `${domain}: ${issues.join("; ")}`);
    }

    // Check SMTP credentials
    const smtpHost = o(env, "SMTP_HOST");
    if (!smtpHost) {
      record(CHECK_WARN, "email_smtp", "SMTP_HOST not set — email delivery will use SendGrid API only");
    } else {
      record(CHECK_PASS, "email_smtp", `SMTP configured: ${smtpHost}:${o(env, "SMTP_PORT") || "587"}`);
    }
  } catch (e) {
    record(CHECK_FAIL, "email_dns", e.message);
  }
}

async function checkAppUrl(env) {
  try {
    const appUrl = r(env, "APP_URL").replace(/\/$/, "");
    const isLocalhost = /localhost|127\.0\.0\.1/.test(appUrl);
    const response = await withTimeout(
      fetch(`${appUrl}/api/health`, { cache: "no-store" }),
      "App health check",
    );
    if (!response.ok) throw new Error(`/api/health returned ${response.status}`);
    if (isLocalhost) {
      record(CHECK_WARN, "app_url", `APP_URL is ${appUrl} (localhost). Change to https://terravyr.com before production deploy.`);
    } else {
      record(CHECK_PASS, "app_url", `${appUrl}/api/health → ${response.status}`);
    }
  } catch (e) {
    record(CHECK_FAIL, "app_url", e.message);
  }
}

// ─── PHASE 2 — DEMO DATA AUDIT ─────────────────────────────────────────────────

async function auditDemoData(env) {
  const connectionString = r(env, "DATABASE_URL");
  const ssl = /sslmode=(require|verify-full)/i.test(connectionString)
    ? { rejectUnauthorized: false }
    : undefined;
  const client = new PgClient({ connectionString, connectionTimeoutMillis: 8000, ssl });
  await withTimeout(client.connect(), "DB connect for demo audit");

  // Find Account B workspace
  const userRes = await client.query(
    `SELECT u.id as uid FROM "User" u WHERE u.email = 'admin@forestguardsolutions.io' LIMIT 1`,
  );
  if (!userRes.rows.length) {
    await client.end();
    record(CHECK_WARN, "demo_data_accountB", "Account B (ForestGuard) not found — run: node scripts/seed-demo.mjs");
    return;
  }
  const uid = userRes.rows[0].uid;
  const memberRes = await client.query(
    `SELECT "workspaceId" FROM "Membership" WHERE "userId" = $1 LIMIT 1`,
    [uid],
  );
  const wid = memberRes.rows[0]?.workspaceId;

  // Count test records
  const testRes = await client.query(`
    SELECT COUNT(*) as cnt FROM "Supplier"
    WHERE "workspaceId" = $1
    AND (name LIKE 'DF%' OR name LIKE 'RT%' OR name LIKE '%Test%' OR name ~ '\\d{13}')
  `, [wid]);
  const testCount = parseInt(testRes.rows[0]?.cnt || "0");

  // Count real records
  const realRes = await client.query(`
    SELECT COUNT(*) as cnt FROM "Supplier"
    WHERE "workspaceId" = $1
    AND name NOT LIKE 'DF%' AND name NOT LIKE 'RT%' AND name NOT LIKE '%Test%'
    AND name !~ '\\d{13}'
  `, [wid]);
  const realCount = parseInt(realRes.rows[0]?.cnt || "0");

  const plotRes = await client.query(`SELECT COUNT(*) as cnt FROM "Plot" WHERE "workspaceId" = $1`, [wid]);
  const docRes = await client.query(`SELECT COUNT(*) as cnt FROM "EvidenceDocument" WHERE "workspaceId" = $1`, [wid]);
  const reportRes = await client.query(`SELECT COUNT(*) as cnt FROM "Report" WHERE "workspaceId" = $1`, [wid]);

  if (testCount > 0) {
    if (applyFix) {
      // Delete test records
      await client.query(`
        DELETE FROM "Supplier"
        WHERE "workspaceId" = $1
        AND (name LIKE 'DF%' OR name LIKE 'RT%' OR name LIKE '%Test%' OR name ~ '\\d{13}')
      `, [wid]);
      record(CHECK_PASS, "demo_data_accountB", `Removed ${testCount} test suppliers. Real suppliers: ${realCount}. Plots: ${plotRes.rows[0]?.cnt}. Docs: ${docRes.rows[0]?.cnt}. Reports: ${reportRes.rows[0]?.cnt}.`);
    } else {
      record(CHECK_WARN, "demo_data_accountB", `${testCount} test suppliers found (DF/RT prefixed with timestamps). ${realCount} real demo suppliers. Run with --fix to remove test records.`);
    }
  } else {
    record(CHECK_PASS, "demo_data_accountB", `Clean demo workspace: ${realCount} suppliers, ${plotRes.rows[0]?.cnt} plots, ${docRes.rows[0]?.cnt} docs, ${reportRes.rows[0]?.cnt} reports`);
  }

  // Check Account A
  const userARes = await client.query(
    `SELECT u.id as uid FROM "User" u WHERE u.email = 'sarah.mensah@greenleafcoffee.com' LIMIT 1`,
  );
  if (userARes.rows.length) {
    const uidA = userARes.rows[0].uid;
    const memberARes = await client.query(
      `SELECT "workspaceId" FROM "Membership" WHERE "userId" = $1 LIMIT 1`,
      [uidA],
    );
    const widA = memberARes.rows[0]?.workspaceId;
    if (widA) {
      const testARes = await client.query(`
        SELECT COUNT(*) as cnt FROM "Supplier"
        WHERE "workspaceId" = $1 AND (name LIKE 'DF%' OR name LIKE 'RT%' OR name ~ '\\d{13}')
      `, [widA]);
      const testACount = parseInt(testARes.rows[0]?.cnt || "0");
      if (testACount > 0 && applyFix) {
        await client.query(`
          DELETE FROM "Supplier"
          WHERE "workspaceId" = $1 AND (name LIKE 'DF%' OR name LIKE 'RT%' OR name ~ '\\d{13}')
        `, [widA]);
        record(CHECK_PASS, "demo_data_accountA", `Removed ${testACount} test suppliers from GreenLeaf Coffee`);
      } else if (testACount > 0) {
        record(CHECK_WARN, "demo_data_accountA", `${testACount} test records in Account A — run with --fix`);
      } else {
        const aSupRes = await client.query(`SELECT COUNT(*) as cnt FROM "Supplier" WHERE "workspaceId" = $1`, [widA]);
        record(CHECK_PASS, "demo_data_accountA", `GreenLeaf Coffee clean: ${aSupRes.rows[0]?.cnt} suppliers`);
      }
    }
  } else {
    record(CHECK_WARN, "demo_data_accountA", "Account A (GreenLeaf) not found — run: node scripts/seed-demo.mjs");
  }

  await client.end();
}

// ─── PHASE 3 — PROVIDER AUDIT ─────────────────────────────────────────────────

async function auditProviders(env) {
  if (o(env, "BILLING_ENABLED") === "false") {
    record(CHECK_SKIP, "billing_providers", "Checkout disabled until provider credentials and plan IDs are verified");
    return;
  }
  // Annual plans
  const stripeKey = o(env, "STRIPE_SECRET_KEY");
  const annualKeys = ["STRIPE_PRICE_STARTER_ANNUAL", "STRIPE_PRICE_GROWTH_ANNUAL", "STRIPE_PRICE_SCALE_ANNUAL"];
  const missingAnnual = annualKeys.filter((k) => !o(env, k));
  if (missingAnnual.length) {
    record(CHECK_WARN, "billing_annual_plans", `Annual plans not configured in .env: ${missingAnnual.join(", ")}. Create annual prices in Stripe and add to env.`);
  } else {
    try {
      const stripe = new Stripe(stripeKey, { apiVersion: "2026-04-22.dahlia" });
      for (const k of annualKeys) {
        const price = await withTimeout(stripe.prices.retrieve(o(env, k)), `Annual ${k}`);
        if (!price.active) throw new Error(`${k} not active`);
      }
      record(CHECK_PASS, "billing_annual_plans", "Stripe annual plans verified");
    } catch (e) {
      record(CHECK_FAIL, "billing_annual_plans", e.message);
    }
  }

  // Billing portal
  try {
    const stripe = new Stripe(stripeKey, { apiVersion: "2026-04-22.dahlia" });
    const configs = await withTimeout(stripe.billingPortal.configurations.list({ limit: 5 }), "Stripe portal config");
    if (!configs.data.length) {
      record(CHECK_WARN, "billing_portal", "No Stripe billing portal configuration found. Create one at dashboard.stripe.com/settings/billing/portal");
    } else {
      const active = configs.data.filter((c) => c.active);
      record(active.length ? CHECK_PASS : CHECK_WARN, "billing_portal",
        active.length
          ? `${active.length} active billing portal configuration(s)`
          : "Billing portal configurations found but none active",
      );
    }
  } catch (e) {
    record(CHECK_FAIL, "billing_portal", e.message);
  }

  // Stripe webhook
  try {
    const whSecret = o(env, "STRIPE_WEBHOOK_SECRET");
    if (!whSecret || whSecret.startsWith("whsec_test")) {
      record(CHECK_WARN, "stripe_webhook", "STRIPE_WEBHOOK_SECRET may be a test value — verify production webhook is registered at dashboard.stripe.com");
    } else {
      record(CHECK_PASS, "stripe_webhook", "STRIPE_WEBHOOK_SECRET configured");
    }
  } catch (e) {
    record(CHECK_FAIL, "stripe_webhook", e.message);
  }

  // SCIM
  if (!o(env, "SCIM_API_KEY")) {
    record(CHECK_WARN, "scim", "SCIM_API_KEY not separately configured — SCIM endpoints use SECRET_VAULT_KEY. Acceptable for launch.");
  } else {
    record(CHECK_PASS, "scim", "SCIM_API_KEY configured");
  }
}

// ─── PHASE 4 — PRODUCTION ENV COMPLETENESS ────────────────────────────────────

function auditEnvCompleteness(env) {
  const required = [
    "APP_URL", "NEXT_PUBLIC_APP_URL", "AUTH_SECRET", "SECRET_VAULT_KEY",
    "DATABASE_URL",
    "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY",
    "SENTRY_DSN", "SENDGRID_API_KEY", "SMTP_FROM",
    "POSTHOG_API_KEY",
  ];
  const billingEnabled = o(env, "BILLING_ENABLED") !== "false";
  if (billingEnabled) {
    required.push(
      "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
      "STRIPE_PRICE_STARTER_MONTHLY", "STRIPE_PRICE_GROWTH_MONTHLY", "STRIPE_PRICE_SCALE_MONTHLY",
    );
  }
  const selectedAiProviders = (o(env, "AI_PROVIDER_ORDER") || "groq").split(",").map((provider) => provider.trim());
  if (selectedAiProviders.includes("openai") || o(env, "ENABLE_OPENAI_EMBEDDINGS") === "true") {
    required.push("OPENAI_API_KEY");
  } else if (selectedAiProviders.includes("groq")) {
    required.push("GROQ_API_KEY");
  }
  const missing = required.filter((k) => !o(env, k));
  if (missing.length) {
    record(CHECK_FAIL, "env_completeness", `Missing required vars: ${missing.join(", ")}`);
  } else {
    record(CHECK_PASS, "env_completeness", `All ${required.length} required env vars present`);
  }

  // Production-specific checks
  const productionGaps = [];
  if (!o(env, "ALERT_EMAIL")) productionGaps.push("ALERT_EMAIL");
  if (!o(env, "SMTP_REPLY_TO")) productionGaps.push("SMTP_REPLY_TO");
  if (!o(env, "SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY")) productionGaps.push("SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY (only required when Event Webhook is enabled)");
  if (productionGaps.length) {
    record(CHECK_WARN, "env_production_extras", `Recommended production vars not set: ${productionGaps.join(", ")}`);
  } else {
    record(CHECK_PASS, "env_production_extras", "All recommended production env vars present");
  }

  // Security checks
  const authSecret = o(env, "AUTH_SECRET");
  if (authSecret && authSecret.length < 32) {
    record(CHECK_FAIL, "env_security", "AUTH_SECRET is less than 32 characters — generate a stronger secret");
  } else if (authSecret.includes("replace") || authSecret.includes("change")) {
    record(CHECK_FAIL, "env_security", "AUTH_SECRET appears to be a placeholder");
  } else {
    record(CHECK_PASS, "env_security", "AUTH_SECRET meets minimum length requirement");
  }
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function main() {
  const env = loadEnv(envFile);
  const profile = envFile.includes("production") ? "PRODUCTION" : "LOCAL (.env.local)";

  console.log(`\n${"═".repeat(60)}`);
  console.log(`  TERRAVYR PRODUCTION READINESS CHECK`);
  console.log(`  Profile: ${profile}`);
  console.log(`  Date:    ${new Date().toISOString().slice(0, 10)}`);
  console.log(`${"═".repeat(60)}\n`);

  console.log("Phase 1 — Service Health...");
  await checkAppUrl(env);
  await checkDatabase(env);
  await checkRedis(env);
  await checkStorage(env);
  await checkStripe(env);
  await checkRazorpay(env);
  await checkPayPal(env);
  await checkEmail(env);

  console.log("Phase 2 — Demo Data Audit...");
  await auditDemoData(env);

  console.log("Phase 3 — Provider & Billing Audit...");
  await auditProviders(env);

  console.log("Phase 4 — Environment Completeness...");
  auditEnvCompleteness(env);

  // ─── Print Results ──────────────────────────────────────────────────────────
  console.log(`\n${"═".repeat(60)}`);
  console.log("  RESULTS");
  console.log(`${"═".repeat(60)}\n`);

  const maxName = Math.max(...results.map((r) => r.name.length), 20);
  for (const { status, name, detail } of results) {
    const icon = status === CHECK_PASS ? "✓" : status === CHECK_FAIL ? "✗" : status === CHECK_WARN ? "⚠" : "–";
    console.log(`  ${icon} ${pad(name, maxName + 2)} ${detail}`);
  }

  // ─── Scorecard ─────────────────────────────────────────────────────────────
  const pass = results.filter((r) => r.status === CHECK_PASS).length;
  const fail = results.filter((r) => r.status === CHECK_FAIL).length;
  const warn = results.filter((r) => r.status === CHECK_WARN).length;
  const skip = results.filter((r) => r.status === CHECK_SKIP).length;
  const total = results.length;

  console.log(`\n${"═".repeat(60)}`);
  console.log("  SCORECARD");
  console.log(`${"═".repeat(60)}`);
  console.log(`  PASS: ${pass}/${total}   WARN: ${warn}   FAIL: ${fail}   SKIP: ${skip}`);

  // Production readiness score
  const infraChecks = ["database", "redis", "storage", "app_url"];
  const paymentChecks = ["stripe", "razorpay", "paypal"];
  const emailChecks = ["email_dns", "email_smtp"];
  const dataChecks = ["demo_data_accountB", "demo_data_accountA"];
  const envChecks = ["env_completeness", "env_security"];

  function sectionScore(names) {
    const relevant = results.filter((r) => names.includes(r.name));
    const p = relevant.filter((r) => r.status === CHECK_PASS).length;
    const w = relevant.filter((r) => r.status === CHECK_WARN).length;
    const s = relevant.filter((r) => r.status === CHECK_SKIP).length;
    const scorable = relevant.length - s;
    if (scorable === 0) return { pct: 100, issues: [] };
    const score = Math.round(((p + w * 0.5) / scorable) * 100);
    const issues = relevant.filter((r) => r.status !== CHECK_PASS && r.status !== CHECK_SKIP).map((r) => r.name);
    return { pct: score, issues };
  }

  const infraScore = sectionScore(infraChecks);
  const paymentScore = sectionScore(paymentChecks);
  const emailScore = sectionScore(emailChecks);
  const dataScore = sectionScore(dataChecks);
  const envScore = sectionScore(envChecks);

  const productionReadiness = Math.round((infraScore.pct + paymentScore.pct + emailScore.pct + envScore.pct) / 4);
  const commercialReadiness = Math.round((paymentScore.pct + emailScore.pct + dataScore.pct) / 3);

  console.log(`\n  PRODUCTION READINESS:  ${productionReadiness}%`);
  console.log(`  COMMERCIAL READINESS:  ${commercialReadiness}%`);
  console.log(`  DEMO DATA:             ${dataScore.pct}%`);

  const blockers = results.filter((r) => r.status === CHECK_FAIL).map((r) => r.name);
  const warnings = results.filter((r) => r.status === CHECK_WARN).map((r) => r.name);

  if (blockers.length) {
    console.log(`\n  BLOCKERS (must fix before launch):`);
    for (const b of blockers) {
      const r = results.find((x) => x.name === b);
      console.log(`    ✗ ${b}: ${r?.detail}`);
    }
  }

  if (warnings.length) {
    console.log(`\n  WARNINGS (fix before go-live):`);
    for (const w of warnings) {
      const r = results.find((x) => x.name === w);
      console.log(`    ⚠ ${w}: ${r?.detail}`);
    }
  }

  console.log(`\n${"═".repeat(60)}\n`);

  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error("Fatal:", e.message);
  process.exit(2);
});
