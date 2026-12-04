import { createHmac, timingSafeEqual } from "node:crypto";
import { requireEnv } from "@/lib/env";
import { planFromId } from "@/lib/stripe";

export type BillingProvider = "stripe" | "razorpay" | "paypal";

const RAZORPAY_API_URL = "https://api.razorpay.com/v1";

export function billingPlan(planId: string) {
  return planFromId(planId);
}

export function billingProviderFromValue(value: unknown): BillingProvider {
  return value === "razorpay" || value === "paypal" ? value : "stripe";
}

export function razorpayPlanIdForPlan(planId: string) {
  const key = `RAZORPAY_PLAN_${billingPlan(planId).id.toUpperCase()}_MONTHLY`;
  return requireEnv([key], `Razorpay ${planId} plan`)[key];
}

export function paypalPlanIdForPlan(planId: string) {
  const key = `PAYPAL_PLAN_${billingPlan(planId).id.toUpperCase()}_MONTHLY`;
  return requireEnv([key], `PayPal ${planId} plan`)[key];
}

export function paypalBaseUrl() {
  const env = process.env.PAYPAL_ENV === "live" ? "live" : "sandbox";
  return env === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

export function paypalMode() {
  return process.env.PAYPAL_ENV === "live" ? "live" : "sandbox";
}

export async function paypalAccessToken() {
  const { PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET } = requireEnv(
    ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET"],
    "PayPal billing",
  );
  const response = await fetch(`${paypalBaseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!response.ok) throw new Error(`PayPal token request failed with ${response.status}.`);
  const data = await response.json() as { access_token?: string };
  if (!data.access_token) throw new Error("PayPal token response did not include an access token.");
  return data.access_token;
}

export type RazorpaySubscriptionResponse = {
  id: string;
  status: string;
  plan_id: string;
  short_url?: string;
};

export type PayPalSubscriptionResponse = {
  id: string;
  status: string;
  links?: Array<{ href: string; rel: string; method?: string }>;
};

export async function createRazorpaySubscription(input: {
  planId: string;
  workspaceId: string;
  workspaceName: string;
  userEmail: string;
}) {
  const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = requireEnv(
    ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],
    "Razorpay billing",
  );
  const plan = billingPlan(input.planId);
  const totalCount = Number(process.env.RAZORPAY_TOTAL_COUNT || 120);
  const response = await fetch(`${RAZORPAY_API_URL}/subscriptions`, {
    method: "POST",
    headers: {
      Authorization: basicAuth(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      plan_id: razorpayPlanIdForPlan(plan.id),
      total_count: totalCount,
      quantity: 1,
      customer_notify: 1,
      notes: {
        workspaceId: input.workspaceId,
        planId: plan.id,
        workspaceName: input.workspaceName,
        email: input.userEmail,
      },
    }),
  });

  if (!response.ok) throw new Error(await providerError("Razorpay subscription create", response));
  return (await response.json()) as RazorpaySubscriptionResponse;
}

export async function fetchRazorpayPlan(planId: string) {
  const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = requireEnv(
    ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],
    "Razorpay billing",
  );
  const response = await fetch(`${RAZORPAY_API_URL}/plans/${planId}`, {
    headers: { Authorization: basicAuth(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) },
  });

  if (!response.ok) throw new Error(await providerError("Razorpay plan retrieve", response));
  return response.json();
}

export async function createPayPalSubscription(input: {
  planId: string;
  workspaceId: string;
  workspaceName: string;
  userEmail: string;
  userName?: string | null;
  appUrl: string;
}) {
  const plan = billingPlan(input.planId);
  const token = await paypalAccessToken();
  const [givenName, ...surname] = (input.userName || input.workspaceName || "Terravyr operator").split(" ");
  const response = await fetch(`${paypalBaseUrl()}/v1/billing/subscriptions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": `${input.workspaceId}-${plan.id}-${Date.now()}`,
    },
    body: JSON.stringify({
      plan_id: paypalPlanIdForPlan(plan.id),
      custom_id: `${input.workspaceId}:${plan.id}`,
      subscriber: {
        name: {
          given_name: givenName || "Terravyr",
          surname: surname.join(" ") || "Operator",
        },
        email_address: input.userEmail,
      },
      application_context: {
        brand_name: "Terravyr",
        locale: "en-US",
        shipping_preference: "NO_SHIPPING",
        user_action: "SUBSCRIBE_NOW",
        return_url: `${input.appUrl}/dashboard?checkout=success&provider=paypal&plan=${plan.id}`,
        cancel_url: `${input.appUrl}/billing?checkout=cancelled&provider=paypal`,
      },
    }),
  });

  if (!response.ok) throw new Error(await providerError("PayPal subscription create", response));
  return (await response.json()) as PayPalSubscriptionResponse;
}

export async function fetchPayPalPlan(planId: string) {
  const token = await paypalAccessToken();
  const response = await fetch(`${paypalBaseUrl()}/v1/billing/plans/${planId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error(await providerError("PayPal plan retrieve", response));
  return response.json();
}

export function paypalApprovalUrl(subscription: PayPalSubscriptionResponse) {
  return subscription.links?.find((link) => link.rel === "approve")?.href;
}

export function verifyRazorpayWebhookSignature(payload: string, signature: string, secret: string) {
  return safeCompare(hmacSha256(payload, secret), signature);
}

export function verifyRazorpaySubscriptionPayment(input: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
  secret: string;
}) {
  return safeCompare(hmacSha256(`${input.paymentId}|${input.subscriptionId}`, input.secret), input.signature);
}

export async function verifyPayPalWebhookSignature(input: {
  headers: Headers;
  payload: unknown;
}) {
  const { PAYPAL_WEBHOOK_ID } = requireEnv(["PAYPAL_WEBHOOK_ID"], "PayPal webhook verification");
  const token = await paypalAccessToken();
  const response = await fetch(`${paypalBaseUrl()}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      auth_algo: requireHeader(input.headers, "paypal-auth-algo"),
      cert_url: requireHeader(input.headers, "paypal-cert-url"),
      transmission_id: requireHeader(input.headers, "paypal-transmission-id"),
      transmission_sig: requireHeader(input.headers, "paypal-transmission-sig"),
      transmission_time: requireHeader(input.headers, "paypal-transmission-time"),
      webhook_id: PAYPAL_WEBHOOK_ID,
      webhook_event: input.payload,
    }),
  });

  if (!response.ok) throw new Error(await providerError("PayPal webhook signature verification", response));
  const data = (await response.json()) as { verification_status?: string };
  return data.verification_status === "SUCCESS";
}

export function paymentEventId(provider: BillingProvider, id: string) {
  return `${provider}:${id}`;
}

function basicAuth(username: string, password: string) {
  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
}

function hmacSha256(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

function safeCompare(expected: string, actual: string) {
  try {
    const left = Buffer.from(expected, "hex");
    const right = Buffer.from(actual, "hex");
    return left.length === right.length && timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

function requireHeader(headers: Headers, name: string) {
  const value = headers.get(name);
  if (!value) throw new Error(`Missing PayPal webhook header: ${name}`);
  return value;
}

async function providerError(label: string, response: Response) {
  const text = await response.text().catch(() => "");
  return `${label} failed with ${response.status}${text ? `: ${text.slice(0, 400)}` : ""}`;
}
