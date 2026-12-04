import "../load-runtime-env";
import { sendEmail } from "../../lib/email";
import { requireAppUrl } from "../../lib/env";
import { alertRecipientsFromEnv, evaluateHealthPayload } from "../../lib/operations-monitor";

const timeoutMs = Number(process.env.PRODUCTION_MONITOR_TIMEOUT_MS || 15_000);

async function main() {
  const appUrl = requireAppUrl();
  const response = await withTimeout(fetch(`${appUrl}/api/health`, { cache: "no-store" }), timeoutMs, "Health check timed out");
  const payload = await response.json().catch(() => ({
    ok: false,
    checks: {
      app: {
        ok: false,
        detail: `Health endpoint returned non-JSON response with status ${response.status}.`,
      },
    },
  }));
  const evaluation = evaluateHealthPayload({
    ...payload,
    ok: response.ok && payload.ok,
  });

  if (evaluation.ok) {
    console.log(`Terravyr production monitor healthy at ${evaluation.checkedAt || new Date().toISOString()}`);
    return;
  }

  const recipients = alertRecipientsFromEnv(process.env.ALERT_EMAIL);
  const lines = [
    `Terravyr production health is failing for ${appUrl}.`,
    "",
    `HTTP status: ${response.status}`,
    `Checked at: ${evaluation.checkedAt || new Date().toISOString()}`,
    "",
    "Failing checks:",
    ...evaluation.failingChecks.map((check) => `- ${check}`),
  ];

  if (!recipients.length) {
    console.error(`${lines.join("\n")}\n\nALERT_EMAIL is not configured; no alert email was sent.`);
    process.exitCode = 1;
    return;
  }

  await Promise.all(
    recipients.map((recipient) =>
      sendEmail({
        to: recipient,
        subject: "Terravyr production health alert",
        text: lines.join("\n"),
      }),
    ),
  );
  console.error(lines.join("\n"));
  process.exitCode = 1;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  return Promise.race<T>([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(message)), ms);
    }),
  ]);
}

main().catch(async (error) => {
  const appUrl = process.env.APP_URL || "unknown APP_URL";
  const message = error instanceof Error ? error.message : String(error);
  const recipients = alertRecipientsFromEnv(process.env.ALERT_EMAIL);

  if (recipients.length) {
    await Promise.all(
      recipients.map((recipient) =>
        sendEmail({
          to: recipient,
          subject: "Terravyr production monitor crashed",
          text: [`Terravyr production monitor failed for ${appUrl}.`, "", message].join("\n"),
        }),
      ),
    ).catch((emailError) => {
      console.error(emailError);
    });
  }

  console.error(message);
  process.exit(1);
});
