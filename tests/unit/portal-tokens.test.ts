import { describe, expect, it } from "vitest";
import { createPortalTokenPair, hashPortalToken } from "../../lib/portal-tokens";

// createPortalTokenPair encrypts the bearer token via the secret vault, which
// requires SECRET_VAULT_KEY. Set it inline like every other env-dependent test.
process.env.SECRET_VAULT_KEY = "test-secret-vault-key";

describe("createPortalTokenPair", () => {
  it("stores a hash that validates the exact raw token shown to suppliers", async () => {
    const pair = await createPortalTokenPair();

    expect(pair.token).toHaveLength(64);
    expect(pair.tokenHash).toBe(await hashPortalToken(pair.token));
  });
});
