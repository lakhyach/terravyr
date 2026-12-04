import { describe, expect, it } from "vitest";
import { assertPublicHttpsUrl } from "../../lib/network-security";

describe("assertPublicHttpsUrl", () => {
  it("rejects non-HTTPS webhook targets", async () => {
    await expect(assertPublicHttpsUrl("http://example.com/webhook")).rejects.toThrow(/HTTPS/);
  });

  it("rejects localhost targets", async () => {
    await expect(assertPublicHttpsUrl("https://localhost/webhook")).rejects.toThrow(/local hostnames|private/);
  });

  it("rejects private IPv4 targets", async () => {
    await expect(assertPublicHttpsUrl("https://192.168.1.2/webhook")).rejects.toThrow(/private address/);
  });
});
