import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

// RFC 4648 Base32 — no padding, uppercase
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(input: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of input.toUpperCase().replace(/=+$/, "").replace(/\s/g, "")) {
    const idx = ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(secret: string, counter: bigint): string {
  const key = base32Decode(secret);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(counter);
  const hmac = createHmac("sha1", key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function generateTotpUri(secret: string, account: string, issuer = "Terravyr"): string {
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?${params.toString()}`;
}

export function verifyTotp(secret: string, token: string, window = 1): boolean {
  const normalized = token.replace(/\s/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  const counter = BigInt(Math.floor(Date.now() / 1000 / 30));
  for (let i = -window; i <= window; i++) {
    const expected = hotp(secret, counter + BigInt(i));
    // Constant-time compare
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(normalized))) return true;
  }
  return false;
}

export function generateBackupCodes(count = 8): string[] {
  return Array.from({ length: count }, () =>
    base32Encode(randomBytes(5)).toLowerCase().match(/.{1,4}/g)!.join("-"),
  );
}

export function hashBackupCode(code: string): string {
  // Simple deterministic hash for lookup — not a password, just deduplication
  return createHash("sha256").update(code.toLowerCase().replace(/\s|-/g, "")).digest("hex");
}

export function verifyBackupCode(code: string, hashes: string[]): { valid: boolean; index: number } {
  const normalized = code.toLowerCase().replace(/\s|-/g, "");
  const hash = hashBackupCode(normalized);
  const index = hashes.findIndex((h) => {
    try {
      return timingSafeEqual(Buffer.from(h), Buffer.from(hash));
    } catch {
      return false;
    }
  });
  return { valid: index !== -1, index };
}
