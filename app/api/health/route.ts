import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { isConfigured, providerStatus } from "@/lib/env";
import { getRedisConnection } from "@/lib/queue";

const DATABASE_HEALTH_TIMEOUT_MS = 8000;
const REDIS_HEALTH_TIMEOUT_MS = 3000;

export async function GET() {
  const checks: Record<string, { ok: boolean; detail?: string }> = {
    app: providerStatus(["APP_URL", "AUTH_SECRET", "SECRET_VAULT_KEY"]).configured
      ? { ok: true }
      : unhealthy("Application runtime is not fully configured.", "APP_URL, AUTH_SECRET, or SECRET_VAULT_KEY missing"),
    database: { ok: false },
    migrations: { ok: false },
    redis: isConfigured("REDIS_URL")
      ? { ok: true }
      : { ok: true, detail: "Optional Redis disabled; rate limits and AI jobs use PostgreSQL." },
    groq: providerStatus(["GROQ_API_KEY"]).configured ? { ok: true } : unhealthy("AI runtime is not fully configured.", "GROQ_API_KEY missing"),
    stripe: process.env.BILLING_ENABLED === "false"
      ? { ok: true, detail: "Checkout disabled until verified payment plans are configured." }
      : providerStatus(["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"]).configured
      ? { ok: true }
      : unhealthy("Billing runtime is not fully configured.", "Stripe secrets missing"),
    storage: providerStatus(["S3_BUCKET", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]).configured
      ? { ok: true }
      : unhealthy("Storage runtime is not fully configured.", "S3/R2 env missing"),
    email: providerStatus(["SENDGRID_API_KEY", "SMTP_FROM"]).configured && process.env.EMAIL_SENDER_VERIFIED === "true"
      ? { ok: true }
      : unhealthy("Email sender is not verified.", "Verify SMTP_FROM in SendGrid and set EMAIL_SENDER_VERIFIED=true."),
    observability: providerStatus(["SENTRY_DSN", "POSTHOG_API_KEY"]).configured
      ? { ok: true }
      : unhealthy("Observability runtime is not fully configured.", "Sentry/PostHog env missing"),
  };

  try {
    const prisma = getPrisma();
    await withTimeout(prisma.$queryRaw`select 1`, DATABASE_HEALTH_TIMEOUT_MS, "Database ping timed out");
    checks.database = { ok: true };

    const tableCheck = await withTimeout(prisma.$queryRaw<Array<{ present: number }>>`
      SELECT COUNT(*)::int AS present
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('Workspace', 'User', 'EvidenceDocument', 'AiJob', 'WebhookDelivery', 'EmailLog', 'MarketingLead')
    `, DATABASE_HEALTH_TIMEOUT_MS, "Migration table check timed out");
    const present = Number(tableCheck[0]?.present || 0);
    checks.migrations = present === 7
      ? { ok: true }
      : {
          ok: false,
          detail: process.env.NODE_ENV === "development" ? `Required tables present: ${present}/7` : "Database migrations are not current.",
        };
  } catch (error) {
    checks.database = {
      ok: false,
      detail: process.env.NODE_ENV === "development" && error instanceof Error
        ? error.message
        : "Database health check failed.",
    };
  }

  if (checks.redis.ok && isConfigured("REDIS_URL")) {
    try {
      const pong = await withTimeout(getRedisConnection().ping(), REDIS_HEALTH_TIMEOUT_MS, "Redis ping timed out");
      checks.redis = pong === "PONG" ? { ok: true } : { ok: false, detail: `Unexpected Redis response: ${pong}` };
    } catch (error) {
      checks.redis = {
        ok: false,
        detail: process.env.NODE_ENV === "development" && error instanceof Error
          ? error.message
          : "Queue health check failed.",
      };
    }
  }

  const ok = Object.values(checks).every((check) => check.ok);

  return NextResponse.json(
    {
      ok,
      checks,
      checkedAt: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}

function unhealthy(publicDetail: string, developmentDetail: string) {
  return {
    ok: false,
    detail: process.env.NODE_ENV === "development" ? developmentDetail : publicDetail,
  };
}

async function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  return Promise.race<T>([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(message)), ms);
    }),
  ]);
}
