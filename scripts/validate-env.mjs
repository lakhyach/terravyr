import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import { z } from "zod";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  if (process.argv[index].startsWith("--")) {
    args.set(process.argv[index].slice(2), process.argv[index + 1]?.startsWith("--") ? "true" : process.argv[index + 1] || "true");
  }
}

const fromProcess = args.has("from-process");
const requestedFiles = fromProcess ? ["process.env"] : args.has("file") ? [String(args.get("file"))] : [".env.local", ".env.production"];
const requestedProfile = args.get("profile") ? String(args.get("profile")) : undefined;

const baseRequiredKeys = [
  "APP_URL",
  "NEXT_PUBLIC_APP_URL",
  "AUTH_SECRET",
  "SECRET_VAULT_KEY",
  "DATABASE_URL",
  "GROQ_API_KEY",
  "S3_BUCKET",
  "S3_REGION",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "SENTRY_DSN",
  "SENDGRID_API_KEY",
  "SMTP_FROM",
  "POSTHOG_API_KEY",
  "POSTHOG_HOST",
];

const productionRequiredKeys = [
  "CRON_SECRET",
  "ALERT_EMAIL",
];

const billingRequiredKeys = [
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_STARTER_MONTHLY",
  "STRIPE_PRICE_GROWTH_MONTHLY",
  "STRIPE_PRICE_SCALE_MONTHLY",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "RAZORPAY_PLAN_STARTER_MONTHLY",
  "RAZORPAY_PLAN_GROWTH_MONTHLY",
  "RAZORPAY_PLAN_SCALE_MONTHLY",
  "PAYPAL_ENV",
  "PAYPAL_CLIENT_ID",
  "PAYPAL_CLIENT_SECRET",
  "PAYPAL_WEBHOOK_ID",
  "PAYPAL_PLAN_STARTER_MONTHLY",
  "PAYPAL_PLAN_GROWTH_MONTHLY",
  "PAYPAL_PLAN_SCALE_MONTHLY",
];

const optionalKeys = [
  "OPENAI_API_KEY",
  "OPENAI_EXTRACTION_MODEL",
  "OPENAI_STREAM_MODEL",
  "OPENAI_EMBEDDING_MODEL",
  "ENABLE_OPENAI_EMBEDDINGS",
  "AI_PROVIDER_ORDER",
  "GROQ_API_KEY",
  "GROQ_EXTRACTION_MODEL",
  "GROQ_FAST_MODEL",
  "GROQ_STREAM_MODEL",
  "GROQ_SEARCH_MODEL",
  "REDIS_URL",
  "STRIPE_PRICE_STARTER_ANNUAL",
  "STRIPE_PRICE_GROWTH_ANNUAL",
  "STRIPE_PRICE_SCALE_ANNUAL",
  "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
  "S3_ENDPOINT",
  "EMAIL_FROM",
  "SMTP_REPLY_TO",
  "SENDGRID_DOMAIN_ID",
  "SENDGRID_EVENT_WEBHOOK_TOLERANCE_SECONDS",
  "LOG_LEVEL",
  "AI_WORKER_CONCURRENCY",
  "RAZORPAY_TOTAL_COUNT",
  "PAYPAL_ENV",
  "BILLING_ENABLED",
  "EMAIL_SENDER_VERIFIED",
  "INDEXNOW_KEY",
  "INDEXNOW_SUBMIT_SECRET",
  "PRODUCTION_MONITOR_TIMEOUT_MS",
  "BACKUP_PREFIX",
  "BACKUP_RETENTION_DAYS",
  "BACKUP_S3_KEY",
  "RESTORE_DATABASE_URL",
  "TRACES_NT_LIVE_SUBMISSION_ENABLED",
  "TRACES_NT_BASE_URL",
  "TRACES_NT_CLIENT_ID",
  "TRACES_NT_CLIENT_SECRET",
  "OPERATOR_EORI_NUMBER",
  "OPERATOR_ADDRESS",
];

const e2eRequiredKeys = [
  "APP_URL",
  "NEXT_PUBLIC_APP_URL",
  "AUTH_SECRET",
  "SECRET_VAULT_KEY",
  "DATABASE_URL",
  "S3_BUCKET",
  "S3_REGION",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "SMTP_FROM",
];

const knownKeys = new Set([...baseRequiredKeys, ...productionRequiredKeys, ...billingRequiredKeys, ...optionalKeys]);

function requiredKeysForProfile(profile, billingEnabled = true) {
  if (profile === "production") {
    return [...baseRequiredKeys, ...productionRequiredKeys, ...(billingEnabled ? billingRequiredKeys : [])];
  }
  if (profile === "e2e") return e2eRequiredKeys;
  return baseRequiredKeys;
}

function schemaForProfile(profile, billingEnabled = true) {
  return z.object(Object.fromEntries(requiredKeysForProfile(profile, billingEnabled).map((key) => [key, z.string().trim().min(1)]))).passthrough();
}

function classifyProfile(filePath) {
  if (requestedProfile) return requestedProfile;
  return filePath.includes("production") ? "production" : "local";
}

function parseUrl(value, label, issues) {
  try {
    return new URL(value);
  } catch {
    issues.push(`${label} must be a valid URL.`);
    return null;
  }
}

function isLoopbackHost(hostname) {
  return ["localhost", "127.0.0.1", "::1", "0.0.0.0"].includes(hostname);
}

function hasPlaceholder(value) {
  return /replace|example|your-|\.{3}|password|USER|HOST|sk-proj-\.\.\.|price_\.\.\./i.test(value);
}

function validateAuthSecret(value, issues) {
  if (value.length < 32) issues.push("AUTH_SECRET must be at least 32 characters.");
  if (hasPlaceholder(value)) issues.push("AUTH_SECRET still looks like a placeholder.");
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((regex) => regex.test(value)).length;
  if (classes < 3) issues.push("AUTH_SECRET should contain at least three character classes for entropy.");
}

function validateFile(filePath) {
  const profile = classifyProfile(filePath);
  const issues = [];
  const warnings = [];

  const parsed = fromProcess ? process.env : existsSync(filePath) ? parse(readFileSync(filePath)) : null;
  if (!parsed) {
    return {
      file: filePath,
      profile,
      ok: false,
      issues: [`${filePath} does not exist.`],
      warnings,
      keys: { present: 0, required: requiredKeysForProfile(profile).length },
    };
  }

  const billingEnabled = parsed.BILLING_ENABLED?.trim().toLowerCase() !== "false";
  const requiredKeys = requiredKeysForProfile(profile, billingEnabled);
  const schemaResult = schemaForProfile(profile, billingEnabled).safeParse(parsed);
  if (!schemaResult.success) {
    const missing = requiredKeys.filter((key) => !parsed[key]?.trim());
    issues.push(...missing.map((key) => `${key} is required.`));
  }

  const appUrl = parsed.APP_URL ? parseUrl(parsed.APP_URL, "APP_URL", issues) : null;
  const publicAppUrl = parsed.NEXT_PUBLIC_APP_URL ? parseUrl(parsed.NEXT_PUBLIC_APP_URL, "NEXT_PUBLIC_APP_URL", issues) : null;
  if (appUrl && publicAppUrl && appUrl.origin !== publicAppUrl.origin) {
    issues.push("APP_URL and NEXT_PUBLIC_APP_URL must share the same origin.");
  }
  if (profile === "production" && appUrl?.protocol !== "https:") issues.push("Production APP_URL must use HTTPS.");
  if (profile === "production" && appUrl && isLoopbackHost(appUrl.hostname)) issues.push("Production APP_URL cannot be localhost.");

  if (parsed.AUTH_SECRET) validateAuthSecret(parsed.AUTH_SECRET, issues);
  if (parsed.SECRET_VAULT_KEY) validateAuthSecret(parsed.SECRET_VAULT_KEY, issues);
  if (parsed.CRON_SECRET && parsed.CRON_SECRET.trim().length < 32) {
    issues.push("CRON_SECRET must be at least 32 characters.");
  }
  if (parsed.BILLING_ENABLED && !["true", "false"].includes(parsed.BILLING_ENABLED.trim().toLowerCase())) {
    issues.push("BILLING_ENABLED must be true or false.");
  }
  if (parsed.EMAIL_SENDER_VERIFIED && !["true", "false"].includes(parsed.EMAIL_SENDER_VERIFIED.trim().toLowerCase())) {
    issues.push("EMAIL_SENDER_VERIFIED must be true or false.");
  }
  if (profile === "production" && parsed.EMAIL_SENDER_VERIFIED !== "true") {
    warnings.push("Email sender verification has not been confirmed; signup and verification emails are not launch-ready.");
  }
  if (parsed.AUTH_SECRET && parsed.SECRET_VAULT_KEY && parsed.AUTH_SECRET === parsed.SECRET_VAULT_KEY) {
    issues.push("SECRET_VAULT_KEY must be distinct from AUTH_SECRET.");
  }

  const databaseUrl = parsed.DATABASE_URL ? parseUrl(parsed.DATABASE_URL, "DATABASE_URL", issues) : null;
  if (databaseUrl && !["postgres:", "postgresql:"].includes(databaseUrl.protocol)) {
    issues.push("DATABASE_URL must be a PostgreSQL URL.");
  }
  if (profile === "production" && databaseUrl && isLoopbackHost(databaseUrl.hostname)) {
    issues.push("Production DATABASE_URL cannot target localhost.");
  }
  if (profile === "production" && databaseUrl && !/sslmode=require|sslmode=verify-full/i.test(databaseUrl.search)) {
    warnings.push("Production DATABASE_URL should include sslmode=require or sslmode=verify-full unless the provider enforces TLS separately.");
  }

  const redisUrl = parsed.REDIS_URL ? parseUrl(parsed.REDIS_URL, "REDIS_URL", issues) : null;
  if (redisUrl && !["redis:", "rediss:"].includes(redisUrl.protocol)) issues.push("REDIS_URL must start with redis:// or rediss://.");
  if (profile === "production" && redisUrl && isLoopbackHost(redisUrl.hostname)) issues.push("Production REDIS_URL cannot target localhost.");
  if (profile === "production" && redisUrl && redisUrl.protocol !== "rediss:") {
    warnings.push("Production REDIS_URL should use rediss:// when supported by the provider.");
  }

  if (parsed.OPENAI_API_KEY && !/^sk-(proj-)?[A-Za-z0-9_-]{20,}$/.test(parsed.OPENAI_API_KEY)) {
    issues.push("OPENAI_API_KEY format is invalid.");
  }
  for (const key of ["OPENAI_EXTRACTION_MODEL", "OPENAI_STREAM_MODEL", "OPENAI_EMBEDDING_MODEL"]) {
    if (parsed[key] && /\s/.test(parsed[key])) issues.push(`${key} must be a model id without whitespace.`);
  }
  if (parsed.AI_PROVIDER_ORDER && !/^(openai|groq)(,(openai|groq))*$/.test(parsed.AI_PROVIDER_ORDER)) {
    issues.push("AI_PROVIDER_ORDER must be a comma-separated list containing openai and/or groq.");
  }
  if (parsed.GROQ_API_KEY && !/^gsk_[A-Za-z0-9_-]{20,}$/.test(parsed.GROQ_API_KEY)) {
    issues.push("GROQ_API_KEY format is invalid.");
  }
  for (const key of ["GROQ_EXTRACTION_MODEL", "GROQ_FAST_MODEL", "GROQ_STREAM_MODEL", "GROQ_SEARCH_MODEL"]) {
    if (parsed[key] && /\s/.test(parsed[key])) issues.push(`${key} must be a Groq model id without whitespace.`);
  }

  if (billingEnabled && parsed.STRIPE_SECRET_KEY && !/^sk_(test|live)_[A-Za-z0-9]+/.test(parsed.STRIPE_SECRET_KEY)) {
    issues.push("STRIPE_SECRET_KEY must start with sk_test_ or sk_live_.");
  }
  if (billingEnabled && parsed.STRIPE_SECRET_KEY && hasPlaceholder(parsed.STRIPE_SECRET_KEY)) {
    issues.push("STRIPE_SECRET_KEY looks like a placeholder.");
  }
  if (billingEnabled && profile === "production" && parsed.STRIPE_SECRET_KEY?.startsWith("sk_test_")) issues.push("Production Stripe key must be live mode.");
  if (billingEnabled && parsed.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY && !/^pk_(test|live)_[A-Za-z0-9]+/.test(parsed.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)) {
    issues.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY must start with pk_test_ or pk_live_.");
  }
  if (billingEnabled && parsed.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY && hasPlaceholder(parsed.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)) {
    issues.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY looks like a placeholder.");
  }
  if (billingEnabled && profile === "production" && parsed.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_test_")) {
    issues.push("Production Stripe publishable key must be live mode.");
  }
  if (billingEnabled && parsed.STRIPE_WEBHOOK_SECRET && !/^whsec_[A-Za-z0-9_]+/.test(parsed.STRIPE_WEBHOOK_SECRET)) {
    issues.push("STRIPE_WEBHOOK_SECRET must start with whsec_.");
  }
  for (const key of billingEnabled ? ["STRIPE_PRICE_STARTER_MONTHLY", "STRIPE_PRICE_GROWTH_MONTHLY", "STRIPE_PRICE_SCALE_MONTHLY"] : []) {
    if (parsed[key] && !/^price_[A-Za-z0-9]+/.test(parsed[key])) issues.push(`${key} must be a Stripe price id.`);
    if (parsed[key] && hasPlaceholder(parsed[key])) issues.push(`${key} looks like a placeholder.`);
  }
  if (billingEnabled && parsed.STRIPE_WEBHOOK_SECRET && hasPlaceholder(parsed.STRIPE_WEBHOOK_SECRET)) {
    issues.push("STRIPE_WEBHOOK_SECRET looks like a placeholder.");
  }

  if (billingEnabled && parsed.RAZORPAY_KEY_ID && !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(parsed.RAZORPAY_KEY_ID)) {
    issues.push("RAZORPAY_KEY_ID must start with rzp_test_ or rzp_live_.");
  }
  if (billingEnabled && parsed.RAZORPAY_KEY_ID && hasPlaceholder(parsed.RAZORPAY_KEY_ID)) issues.push("RAZORPAY_KEY_ID looks like a placeholder.");
  if (billingEnabled && profile === "production" && parsed.RAZORPAY_KEY_ID?.startsWith("rzp_test_")) {
    issues.push("Production Razorpay key must be live mode.");
  }
  if (billingEnabled && parsed.RAZORPAY_KEY_SECRET && hasPlaceholder(parsed.RAZORPAY_KEY_SECRET)) {
    issues.push("RAZORPAY_KEY_SECRET looks like a placeholder.");
  }
  if (billingEnabled && parsed.RAZORPAY_WEBHOOK_SECRET && parsed.RAZORPAY_WEBHOOK_SECRET.length < 16) {
    issues.push("RAZORPAY_WEBHOOK_SECRET must be at least 16 characters.");
  }
  for (const key of billingEnabled ? ["RAZORPAY_PLAN_STARTER_MONTHLY", "RAZORPAY_PLAN_GROWTH_MONTHLY", "RAZORPAY_PLAN_SCALE_MONTHLY"] : []) {
    if (parsed[key] && !/^plan_[A-Za-z0-9]+$/.test(parsed[key])) issues.push(`${key} must be a Razorpay plan id.`);
  if (billingEnabled && parsed[key] && hasPlaceholder(parsed[key])) issues.push(`${key} looks like a placeholder.`);
  }
  if (billingEnabled && parsed.RAZORPAY_WEBHOOK_SECRET && hasPlaceholder(parsed.RAZORPAY_WEBHOOK_SECRET)) {
    issues.push("RAZORPAY_WEBHOOK_SECRET looks like a placeholder.");
  }

  if (billingEnabled && parsed.PAYPAL_ENV && !["sandbox", "live"].includes(parsed.PAYPAL_ENV)) {
    issues.push("PAYPAL_ENV must be sandbox or live.");
  }
  if (billingEnabled && profile === "production" && parsed.PAYPAL_ENV !== "live") issues.push("Production PAYPAL_ENV must be live.");
  for (const key of billingEnabled ? ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID"] : []) {
    if (parsed[key] && hasPlaceholder(parsed[key])) issues.push(`${key} looks like a placeholder.`);
  }
  for (const key of billingEnabled ? ["PAYPAL_PLAN_STARTER_MONTHLY", "PAYPAL_PLAN_GROWTH_MONTHLY", "PAYPAL_PLAN_SCALE_MONTHLY"] : []) {
    if (parsed[key] && !/^P-[A-Za-z0-9_-]+$/.test(parsed[key])) issues.push(`${key} must be a PayPal billing plan id.`);
    if (parsed[key] && hasPlaceholder(parsed[key])) issues.push(`${key} looks like a placeholder.`);
  }

  if (parsed.S3_ENDPOINT) parseUrl(parsed.S3_ENDPOINT, "S3_ENDPOINT", issues);
  if (parsed.S3_BUCKET && !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/i.test(parsed.S3_BUCKET)) issues.push("S3_BUCKET name format is invalid.");
  if (parsed.S3_ACCESS_KEY_ID && hasPlaceholder(parsed.S3_ACCESS_KEY_ID)) issues.push("S3_ACCESS_KEY_ID looks like a placeholder.");
  if (parsed.S3_SECRET_ACCESS_KEY && hasPlaceholder(parsed.S3_SECRET_ACCESS_KEY)) issues.push("S3_SECRET_ACCESS_KEY looks like a placeholder.");

  if (parsed.SENTRY_DSN) parseUrl(parsed.SENTRY_DSN, "SENTRY_DSN", issues);
  if (parsed.SENDGRID_API_KEY && !/^SG\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(parsed.SENDGRID_API_KEY)) {
    issues.push("SENDGRID_API_KEY must look like a SendGrid API key.");
  }
  if (parsed.SMTP_FROM && !/<[^@\s]+@[^>\s]+\.[^>\s]+>$|^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(parsed.SMTP_FROM)) {
    issues.push("SMTP_FROM must contain a valid sender email.");
  }
  if (profile === "production" && parsed.SMTP_FROM) {
    const fromEmail = (parsed.SMTP_FROM.match(/<([^>]+)>$/)?.[1] || parsed.SMTP_FROM).toLowerCase();
    const senderDomain = fromEmail.split("@")[1];
    if (appUrl?.hostname && senderDomain && senderDomain !== appUrl.hostname && !senderDomain.endsWith(`.${appUrl.hostname}`)) {
      warnings.push("SMTP_FROM uses an external sender domain; verify this sender with the configured email provider before launch.");
    }
  }
  if (parsed.SMTP_REPLY_TO && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(parsed.SMTP_REPLY_TO)) {
    issues.push("SMTP_REPLY_TO must be a valid email address.");
  }
  if (parsed.SENDGRID_DOMAIN_ID && !/^\d+$/.test(parsed.SENDGRID_DOMAIN_ID)) {
    warnings.push("SENDGRID_DOMAIN_ID is normally numeric; leave it empty to auto-discover by SMTP_FROM domain.");
  }
  if (parsed.SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY && hasPlaceholder(parsed.SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY)) {
    issues.push("SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY looks like a placeholder.");
  }
  if (profile === "production" && !parsed.SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY) {
    warnings.push("SendGrid event webhook signature validation is unavailable until SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY is configured.");
  }
  if (
    parsed.SENDGRID_EVENT_WEBHOOK_TOLERANCE_SECONDS &&
    (!/^\d+$/.test(parsed.SENDGRID_EVENT_WEBHOOK_TOLERANCE_SECONDS) ||
      Number(parsed.SENDGRID_EVENT_WEBHOOK_TOLERANCE_SECONDS) < 60)
  ) {
    issues.push("SENDGRID_EVENT_WEBHOOK_TOLERANCE_SECONDS must be an integer of at least 60 seconds.");
  }
  if (parsed.POSTHOG_HOST) parseUrl(parsed.POSTHOG_HOST, "POSTHOG_HOST", issues);
  if (parsed.POSTHOG_API_KEY && hasPlaceholder(parsed.POSTHOG_API_KEY)) issues.push("POSTHOG_API_KEY looks like a placeholder.");
  if (parsed.ALERT_EMAIL) {
    const invalidEmails = parsed.ALERT_EMAIL.split(/[;,]/)
      .map((email) => email.trim())
      .filter((email) => email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));
    if (invalidEmails.length) issues.push(`ALERT_EMAIL contains invalid email addresses: ${invalidEmails.join(", ")}.`);
  }
  if (parsed.BACKUP_RETENTION_DAYS && (!/^\d+$/.test(parsed.BACKUP_RETENTION_DAYS) || Number(parsed.BACKUP_RETENTION_DAYS) < 1)) {
    issues.push("BACKUP_RETENTION_DAYS must be an integer of at least 1.");
  }
  if (parsed.RESTORE_DATABASE_URL) parseUrl(parsed.RESTORE_DATABASE_URL, "RESTORE_DATABASE_URL", issues);

  const unknownPublic = Object.keys(parsed).filter((key) => key.startsWith("NEXT_PUBLIC_") && !knownKeys.has(key) && key !== "NEXT_PUBLIC_APP_URL");
  if (unknownPublic.length) warnings.push(`Unknown NEXT_PUBLIC_ keys will be exposed to browsers: ${unknownPublic.join(", ")}`);

  return {
    file: filePath,
    profile,
    ok: issues.length === 0,
    issues,
    warnings,
    keys: {
      present: requiredKeys.filter((key) => parsed[key]?.trim()).length,
      required: requiredKeys.length,
    },
  };
}

const results = requestedFiles.map(validateFile);

for (const result of results) {
  console.log(`\n${result.ok ? "PASS" : "FAIL"} ${result.file} (${result.profile})`);
  console.log(`Required keys: ${result.keys.present}/${result.keys.required}`);
  for (const issue of result.issues) console.log(`- ${issue}`);
  for (const warning of result.warnings) console.log(`! ${warning}`);
}

if (results.some((result) => !result.ok)) process.exit(1);
