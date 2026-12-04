import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  if (process.argv[index].startsWith("--")) {
    args.set(process.argv[index].slice(2), process.argv[index + 1]?.startsWith("--") ? "true" : process.argv[index + 1] || "true");
  }
}

const envFile = String(args.get("file") || ".env.local");
const shouldWrite = args.get("write") !== "false";
const source = readFileSync(envFile, "utf8");
const env = parse(source);

const plans = [
  { key: "PAYPAL_PLAN_STARTER_MONTHLY", name: "Terravyr Starter", price: "129.00" },
  { key: "PAYPAL_PLAN_GROWTH_MONTHLY", name: "Terravyr Growth", price: "399.00" },
  { key: "PAYPAL_PLAN_SCALE_MONTHLY", name: "Terravyr Scale", price: "999.00" },
];

function required(key) {
  const value = env[key]?.trim();
  if (!value) throw new Error(`${key} is missing.`);
  return value;
}

function baseUrl() {
  return required("PAYPAL_ENV") === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl()}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${await token()}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...options.headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${options.method || "GET"} ${path} failed with ${response.status}: ${body}`);
  }

  if (response.status === 204) return null;
  return response.json();
}

let cachedToken;
async function token() {
  if (cachedToken) return cachedToken;
  const response = await fetch(`${baseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${required("PAYPAL_CLIENT_ID")}:${required("PAYPAL_CLIENT_SECRET")}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!response.ok) throw new Error(`PayPal token request failed with ${response.status}.`);
  const data = await response.json();
  if (!data.access_token) throw new Error("PayPal token response did not include access_token.");
  cachedToken = data.access_token;
  return cachedToken;
}

function webhookUrl() {
  if (env.PAYPAL_WEBHOOK_URL?.startsWith("https://")) return env.PAYPAL_WEBHOOK_URL;
  if (env.APP_URL?.startsWith("https://")) return `${env.APP_URL.replace(/\/$/, "")}/api/webhooks/paypal`;
  return "https://terravyr.com/api/webhooks/paypal";
}

function replaceEnvValue(text, key, value) {
  const escaped = value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
  const line = `${key}="${escaped}"`;
  const regex = new RegExp(`^${key}=.*$`, "m");
  return regex.test(text) ? text.replace(regex, line) : `${text.trimEnd()}\n${line}\n`;
}

const product = await request("/v1/catalogs/products", {
  method: "POST",
  body: JSON.stringify({
    name: `Terravyr Evidence Infrastructure ${new Date().toISOString().slice(0, 10)}`,
    description: "AI-powered evidence infrastructure for regenerative and compliant agri-food supply chains.",
    type: "SERVICE",
    category: "SOFTWARE",
  }),
});

const updates = {};
for (const plan of plans) {
  const created = await request("/v1/billing/plans", {
    method: "POST",
    body: JSON.stringify({
      product_id: product.id,
      name: plan.name,
      description: `${plan.name} monthly subscription`,
      billing_cycles: [
        {
          frequency: { interval_unit: "MONTH", interval_count: 1 },
          tenure_type: "REGULAR",
          sequence: 1,
          total_cycles: 0,
          pricing_scheme: {
            fixed_price: { value: plan.price, currency_code: "USD" },
          },
        },
      ],
      payment_preferences: {
        auto_bill_outstanding: true,
        setup_fee_failure_action: "CONTINUE",
        payment_failure_threshold: 3,
      },
      taxes: { percentage: "0", inclusive: false },
    }),
  });

  if (created.status !== "ACTIVE") {
    await request(`/v1/billing/plans/${created.id}/activate`, { method: "POST" });
  }
  updates[plan.key] = created.id;
}

const webhook = await request("/v1/notifications/webhooks", {
  method: "POST",
  body: JSON.stringify({
    url: webhookUrl(),
    event_types: [
      { name: "BILLING.SUBSCRIPTION.CREATED" },
      { name: "BILLING.SUBSCRIPTION.ACTIVATED" },
      { name: "BILLING.SUBSCRIPTION.CANCELLED" },
      { name: "BILLING.SUBSCRIPTION.SUSPENDED" },
      { name: "BILLING.SUBSCRIPTION.PAYMENT.FAILED" },
    ],
  }),
});
updates.PAYPAL_WEBHOOK_ID = webhook.id;

if (shouldWrite) {
  let next = source;
  for (const [key, value] of Object.entries(updates)) next = replaceEnvValue(next, key, value);
  writeFileSync(envFile, next);
}

console.log(`PayPal ${required("PAYPAL_ENV")} bootstrap complete: ${plans.length} plans and 1 webhook configured.`);
