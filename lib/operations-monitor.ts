type HealthCheck = {
  ok?: boolean;
  detail?: string;
};

type HealthPayload = {
  ok?: boolean;
  checks?: Record<string, HealthCheck>;
  checkedAt?: string;
};

export type HealthEvaluation = {
  ok: boolean;
  failingChecks: string[];
  checkedAt: string | null;
};

export function evaluateHealthPayload(payload: HealthPayload): HealthEvaluation {
  const checks = payload.checks || {};
  const failingChecks = Object.entries(checks)
    .filter(([, check]) => !check.ok)
    .map(([name, check]) => `${name}: ${check.detail || "failed"}`);

  return {
    ok: Boolean(payload.ok) && failingChecks.length === 0,
    failingChecks,
    checkedAt: payload.checkedAt || null,
  };
}

export function alertRecipientsFromEnv(value: string | undefined) {
  return (value || "")
    .split(/[;,]/)
    .map((email) => email.trim())
    .filter((email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));
}
