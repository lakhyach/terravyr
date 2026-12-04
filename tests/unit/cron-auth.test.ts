import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { isCronAuthorized } from "../../lib/cron-auth";

/**
 * Cron endpoints are mutating batch jobs (evidence lifecycle, GFW scans).
 * Authorization must fail CLOSED: with no CRON_SECRET configured the request
 * is rejected, never implicitly allowed, and comparison must be constant-time
 * so the secret cannot be leaked via timing. These tests pin that contract.
 *
 * CRON_SECRET is forced for every case so the test environment's own value
 * (loaded from .env.local) cannot interfere.
 */
describe("cron authorization", () => {
  const secret = "unit-test-cron-secret";
  const prev = process.env.CRON_SECRET;

  beforeEach(() => {
    process.env.CRON_SECRET = secret;
  });
  afterEach(() => {
    if (prev === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prev;
  });

  function reqWith(authHeader: string | null) {
    const headers = new Headers();
    if (authHeader !== null) headers.set("authorization", authHeader);
    return new NextRequest("https://terravyr.com/api/cron/test", { headers });
  }

  it("accepts the exact Bearer token", () => {
    expect(isCronAuthorized(reqWith(`Bearer ${secret}`))).toBe(true);
  });

  it("rejects when CRON_SECRET is unset (fail-closed, not fail-open)", () => {
    delete process.env.CRON_SECRET;
    expect(isCronAuthorized(reqWith(`Bearer ${secret}`))).toBe(false);
  });

  it("rejects a missing authorization header", () => {
    expect(isCronAuthorized(reqWith(null))).toBe(false);
  });

  it("rejects a tampered token (one character off)", () => {
    expect(isCronAuthorized(reqWith(`Bearer ${secret}x`))).toBe(false);
    expect(isCronAuthorized(reqWith(`Bearer x${secret}`))).toBe(false);
  });

  it("does not accept the secret without the Bearer prefix", () => {
    expect(isCronAuthorized(reqWith(secret))).toBe(false);
  });
});
