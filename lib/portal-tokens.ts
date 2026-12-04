import { sha256 } from "@/lib/lifecycle-email";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { requireSecretVaultKey } from "@/lib/env";

export function generatePortalToken() {
  return crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
}

export async function hashPortalToken(token: string) {
  return sha256(token);
}

export async function createPortalTokenPair() {
  const token = generatePortalToken();
  const tokenHash = await hashPortalToken(token);
  return { token, tokenHash, storageToken: encryptPortalToken(token) };
}

/** Store only an authenticated encrypted representation of the bearer token. */
export function encryptPortalToken(token: string) {
  const key = createHash("sha256").update(requireSecretVaultKey(), "utf8").digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}
