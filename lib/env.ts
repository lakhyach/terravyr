import { z } from "zod";

export class InfrastructureError extends Error {
  statusCode = 503;

  constructor(
    public feature: string,
    public missing: string[],
  ) {
    super(
      `${feature} is not configured. Missing environment variable${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}`,
    );
    this.name = "InfrastructureError";
  }
}

const envNameSchema = z.string().min(1);

export function getEnv(name: string) {
  envNameSchema.parse(name);
  const value = process.env[name];
  return value && value.trim().length > 0 ? value : undefined;
}

export function isConfigured(name: string) {
  return Boolean(getEnv(name));
}

export function requireEnv(names: string[], feature: string) {
  const missing = names.filter((name) => !getEnv(name));

  if (missing.length) {
    throw new InfrastructureError(feature, missing);
  }

  return Object.fromEntries(names.map((name) => [name, getEnv(name)!])) as Record<string, string>;
}

export function requireAppUrl() {
  return requireEnv(["APP_URL"], "Application URL").APP_URL.replace(/\/$/, "");
}

export function requireAuthSecret() {
  return requireEnv(["AUTH_SECRET"], "Session signing").AUTH_SECRET;
}

export function requireSecretVaultKey() {
  return requireEnv(["SECRET_VAULT_KEY"], "Secret vault encryption").SECRET_VAULT_KEY;
}

export function providerStatus(names: string[]) {
  const missing = names.filter((name) => !isConfigured(name));

  return {
    configured: missing.length === 0,
    missing,
  };
}
