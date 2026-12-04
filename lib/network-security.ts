import dns from "node:dns/promises";
import net from "node:net";

const blockedHostnames = new Set(["localhost", "localhost.localdomain"]);
const DNS_LOOKUP_TIMEOUT_MS = 5000;

export async function assertPublicHttpsUrl(value: string, feature = "Outbound request") {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${feature} URL is invalid.`);
  }

  if (url.protocol !== "https:") throw new Error(`${feature} URL must use HTTPS.`);
  if (url.username || url.password) throw new Error(`${feature} URL cannot include credentials.`);
  const hostname = url.hostname.toLowerCase();
  if (blockedHostnames.has(hostname) || hostname.endsWith(".local")) {
    throw new Error(`${feature} URL cannot target local hostnames.`);
  }

  const addresses = net.isIP(hostname)
    ? [{ address: hostname }]
    : await withTimeout(
        dns.lookup(hostname, { all: true, verbatim: false }),
        DNS_LOOKUP_TIMEOUT_MS,
        `${feature} URL hostname lookup timed out.`,
      );

  if (!addresses.length) throw new Error(`${feature} URL hostname did not resolve.`);
  const blocked = addresses.find((address) => isPrivateAddress(address.address));
  if (blocked) throw new Error(`${feature} URL resolved to a private address.`);

  return url;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  return Promise.race<T>([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(message)), ms);
    }),
  ]);
}

function isPrivateAddress(address: string) {
  const version = net.isIP(address);
  if (version === 4) {
    const [a, b] = address.split(".").map(Number);
    return (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      a === 0 ||
      a >= 224
    );
  }

  if (version === 6) {
    const normalized = address.toLowerCase();
    return (
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80:") ||
      normalized === "::" ||
      normalized.startsWith("ff")
    );
  }

  return true;
}
