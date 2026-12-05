import { spawnSync } from "node:child_process";
import { createConnection } from "node:net";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "dotenv";

const root = process.cwd();
const envFile = resolve(root, ".env.e2e.local");

if (!existsSync(envFile)) {
  console.error("E2E configuration is missing. Copy .env.e2e.example to .env.e2e.local and review its local-only values.");
  process.exit(1);
}

const e2eEnv = parse(readFileSync(envFile));

function requireLoopbackHttpUrl(key) {
  let url;
  try {
    url = new URL(e2eEnv[key] ?? "");
  } catch {
    console.error(`${key} must be a valid local URL in .env.e2e.local.`);
    process.exit(1);
  }
  if (!["http:", "https:"].includes(url.protocol) || !["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname)) {
    console.error(`${key} must point to a loopback app; E2E configuration cannot reference a hosted site.`);
    process.exit(1);
  }
  return url;
}

function checkPort(url, label) {
  return new Promise((resolveCheck) => {
    const defaultPort = url.protocol === "postgres:" || url.protocol === "postgresql:"
      ? 5432
      : url.protocol === "rediss:"
        ? 6380
        : 6379;
    const socket = createConnection({
      host: url.hostname.replace(/^\[|\]$/g, ""),
      port: Number(url.port || defaultPort),
    });
    const finish = (ok) => {
      socket.destroy();
      resolveCheck(ok);
    };
    socket.setTimeout(1500);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
    socket.once("close", () => undefined);
  }).then((ok) => {
    if (!ok) {
      console.error(`${label} is not reachable. Start the isolated E2E PostgreSQL service before running browser tests.`);
      process.exitCode = 1;
    }
    return ok;
  });
}

function run(label, args, env = process.env) {
  console.log(`\n> ${label}`);
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: "inherit" });
  if (result.error) {
    console.error(result.error.message);
    process.exit(result.status ?? 1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

let dbUrl;
try {
  dbUrl = new URL(process.env.TERRAVYR_E2E_DATABASE_URL ?? e2eEnv.DATABASE_URL ?? "");
} catch {
  console.error("TERRAVYR_E2E_DATABASE_URL / DATABASE_URL must be a valid loopback PostgreSQL URL.");
  process.exit(1);
}
if (!["postgres:", "postgresql:"].includes(dbUrl.protocol) || !["localhost", "127.0.0.1", "::1", "[::1]"].includes(dbUrl.hostname)) {
  console.error("TERRAVYR_E2E_DATABASE_URL / DATABASE_URL must point to a loopback PostgreSQL service.");
  process.exit(1);
}
if (!/^\/terravyr_e2e(?:_[a-z0-9_]+)?$/i.test(dbUrl.pathname)) {
  console.error("E2E database must be named terravyr_e2e or use the terravyr_e2e_ prefix.");
  process.exit(1);
}
requireLoopbackHttpUrl("APP_URL");
requireLoopbackHttpUrl("NEXT_PUBLIC_APP_URL");
const baseUrl = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3002");
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(baseUrl.hostname)) {
  console.error("PLAYWRIGHT_BASE_URL must use loopback; E2E tests never target a hosted deployment.");
  process.exit(1);
}

run("Validate isolated E2E environment", ["scripts/validate-env.mjs", "--file", ".env.e2e.local", "--profile", "e2e"]);

const servicesReady = await Promise.all([checkPort(dbUrl, "E2E PostgreSQL")]);
if (!servicesReady.every(Boolean)) process.exit(1);

const childEnv = {
  ...process.env,
  ...e2eEnv,
  DATABASE_URL: dbUrl.toString(),
  // Exercise the PostgreSQL-backed free deployment path; Redis is optional.
  REDIS_URL: "",
  TERRAVYR_E2E_RELAX_SIGNIN_LIMIT: "1",
  NODE_ENV: process.env.PLAYWRIGHT_DEV_SERVER === "true" ? "development" : "production",
  EMAIL_SENDER_VERIFIED: "true",
  ENV_FILE: ".env.e2e.local",
  DOTENV_CONFIG_PATH: ".env.e2e.local",
  PLAYWRIGHT_BASE_URL: baseUrl.origin,
  APP_URL: baseUrl.origin,
  NEXT_PUBLIC_APP_URL: baseUrl.origin,
};

const privateRuntimeKeys = /^(?:DATABASE_|REDIS_|OPENAI_|GROQ_|STRIPE_|RAZORPAY_|PAYPAL_|S3_|AWS_|SENDGRID_|SMTP_|SENTRY_|POSTHOG_|AUTH_SECRET$|SECRET_VAULT_KEY$|CRON_SECRET$|APP_URL$|NEXT_PUBLIC_APP_URL$|NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY$|AI_PROVIDER_ORDER$|EMAIL_PROVIDER$)/;
for (const key of Object.keys(childEnv)) {
  if (privateRuntimeKeys.test(key) && !Object.hasOwn(e2eEnv, key)) delete childEnv[key];
}

run("Apply local E2E database migrations", ["node_modules/prisma/build/index.js", "migrate", "deploy"], childEnv);
run("Seed the local E2E workspace", ["node_modules/tsx/dist/cli.mjs", "scripts/seed-e2e.ts"], childEnv);
run("Seed additional local synthetic workflows", ["scripts/seed-demo.mjs"], childEnv);
run("Run Playwright E2E flows", ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)], childEnv);
