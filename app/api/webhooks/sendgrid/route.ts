import { createVerify } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { getEnv, InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";

export const runtime = "nodejs";

const SIGNATURE_HEADER = "x-twilio-email-event-webhook-signature";
const TIMESTAMP_HEADER = "x-twilio-email-event-webhook-timestamp";

type SendGridEvent = {
  email?: string;
  event?: string;
  timestamp?: number;
  sg_event_id?: string;
  sg_message_id?: string;
  reason?: string;
  status?: string;
  response?: string;
  [key: string]: unknown;
};

function publicKeyPem(value: string) {
  const normalized = value.replace(/\\n/g, "\n").trim();
  if (normalized.includes("BEGIN PUBLIC KEY")) return normalized;

  const compact = normalized.replace(/\s/g, "");
  const wrapped = compact.match(/.{1,64}/g)?.join("\n");
  return `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`;
}

function timestampIsFresh(timestamp: string) {
  const timestampSeconds = Number(timestamp);
  const toleranceSeconds = Number(getEnv("SENDGRID_EVENT_WEBHOOK_TOLERANCE_SECONDS") || "300");

  if (!Number.isFinite(timestampSeconds) || !Number.isFinite(toleranceSeconds)) return false;
  return Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds) <= toleranceSeconds;
}

function verifySendGridSignature({
  body,
  publicKey,
  signature,
  timestamp,
}: {
  body: string;
  publicKey: string;
  signature: string;
  timestamp: string;
}) {
  if (!timestampIsFresh(timestamp)) return false;

  try {
    const verifier = createVerify("sha256");
    verifier.update(timestamp + body);
    verifier.end();
    return verifier.verify(publicKeyPem(publicKey), signature, "base64");
  } catch {
    return false;
  }
}

function toJsonValue(value: unknown) {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function POST(request: NextRequest) {
  const publicKey = getEnv("SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY");
  if (!publicKey) {
    return infrastructureJson(
      new InfrastructureError("SendGrid event webhook", ["SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY"]),
    );
  }

  const signature = request.headers.get(SIGNATURE_HEADER);
  const timestamp = request.headers.get(TIMESTAMP_HEADER);
  const body = await request.text();

  if (!signature || !timestamp) {
    return jsonError("Missing SendGrid event webhook signature headers.", 401);
  }

  if (!verifySendGridSignature({ body, publicKey, signature, timestamp })) {
    return jsonError("Invalid SendGrid event webhook signature.", 401);
  }

  let events: SendGridEvent[];
  try {
    const parsed = JSON.parse(body);
    events = Array.isArray(parsed) ? parsed : [];
  } catch {
    return jsonError("Invalid SendGrid event webhook payload.", 400);
  }

  if (!events.length) return jsonError("SendGrid event webhook payload must be a non-empty array.", 400);

  const prisma = getPrisma();
  await prisma.customerLifecycleEvent.createMany({
    data: events.map((event) => ({
      actorEmail: typeof event.email === "string" ? event.email.toLowerCase() : null,
      event: `email.${typeof event.event === "string" ? event.event : "unknown"}`,
      metadata: {
        provider: "sendgrid",
        eventId: event.sg_event_id ?? null,
        messageId: event.sg_message_id ?? null,
        reason: event.reason ?? null,
        response: event.response ?? null,
        status: event.status ?? null,
        timestamp: event.timestamp ?? null,
        payload: toJsonValue(event),
      } satisfies Prisma.InputJsonObject,
    })),
  });

  return NextResponse.json({ received: events.length });
}
