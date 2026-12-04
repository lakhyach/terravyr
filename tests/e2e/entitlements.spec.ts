import { expect, test } from "@playwright/test";

async function createWorkspace(page: import("@playwright/test").Page, prefix: string) {
  const id = `${Date.now()}-${Math.round(Math.random() * 10000)}`;
  const email = `${prefix}.${id}@example.com`;

  const signup = await page.request.post("/api/auth/signup", {
    multipart: {
      name: "Quota Operator",
      email,
      password: "EvidencePass123!",
      company: `Quota Corridor ${id}`,
      commodity: "Coffee",
      region: "India, EU",
    },
    maxRedirects: 0,
  });
  expect(signup.status(), await signup.text()).toBe(303);

  return id;
}

test.describe("plan entitlement enforcement", () => {
  test.setTimeout(180_000);

  test("trial workspaces are blocked at server-side quota boundaries", async ({ page }) => {
    const id = await createWorkspace(page, "quota.trial");

    for (let index = 0; index < 10; index += 1) {
      const response = await page.request.post("/api/suppliers", {
        data: {
          name: `Quota Supplier ${index} ${id}`,
          country: "India",
          commodity: "Coffee",
        },
      });
      expect(response.status(), `supplier ${index}: ${await response.text()}`).toBe(201);
    }

    const overSupplier = await page.request.post("/api/suppliers", {
      data: { name: `Quota Supplier over ${id}`, country: "India", commodity: "Coffee" },
    });
    expect(overSupplier.status()).toBe(402);
    const overSupplierBody = await overSupplier.json() as { details: { feature: string; limit: number } };
    expect(overSupplierBody.details.feature).toBe("supplier");
    expect(overSupplierBody.details.limit).toBe(10);

    const token = await page.request.post("/api/developers/tokens", { data: { name: "ERP sync" } });
    expect(token.status(), await token.text()).toBe(200);
    const overToken = await page.request.post("/api/developers/tokens", { data: { name: "Second ERP sync" } });
    expect(overToken.status()).toBe(402);
    expect(((await overToken.json()) as { details: { feature: string } }).details.feature).toBe("api_token");

    const webhook = await page.request.post("/api/developers/webhooks", {
      data: { url: `https://example.com/terravyr/quota-${id}`, events: ["report.exported"] },
    });
    expect(webhook.status(), await webhook.text()).toBe(200);
    const overWebhook = await page.request.post("/api/developers/webhooks", {
      data: { url: `https://example.com/terravyr/quota-over-${id}`, events: ["report.exported"] },
    });
    expect(overWebhook.status()).toBe(402);
    expect(((await overWebhook.json()) as { details: { feature: string } }).details.feature).toBe("webhook");

    const tooManyUploads = await page.request.post("/api/uploads/sign", {
      data: {
        files: Array.from({ length: 4 }, (_, index) => ({
          name: `quota-${index}.txt`,
          type: "text/plain",
          size: 64,
        })),
      },
    });
    expect(tooManyUploads.status()).toBe(402);
    expect(((await tooManyUploads.json()) as { details: { feature: string } }).details.feature).toBe("upload_files");

    const firstExport = await page.request.get("/api/exports/audit-pack");
    expect(firstExport.status(), await firstExport.text()).toBe(200);
    const overExport = await page.request.get("/api/exports/audit-pack");
    expect(overExport.status()).toBe(402);
    expect(((await overExport.json()) as { details: { feature: string } }).details.feature).toBe("export");
  });
});
