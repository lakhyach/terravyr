import { expect, request as playwrightRequest, test } from "@playwright/test";

const localBaseURL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3002";
const apiTimeout = 120_000;

const evidenceText = `
Verdant Origin Cooperative supplied coffee lots TC-2026-441 from Kodagu, India.
The pack includes farmer consent, polygon boundary coordinates, legality declaration,
no-deforestation attestation after 2020, harvest records, transport invoices, and
buyer due-diligence notes for EUDR and Scope 3 review. The compliance manager marked
two missing items for auditor review: pesticide log and cooperative bank certificate.
`;

async function expectJsonOk(response: ApiResponse, label: string) {
  const body = await response.json().catch(() => ({}));
  expect(response.ok(), `${label}: ${response.status()} ${JSON.stringify(body)}`).toBeTruthy();
  return body;
}

type ApiResponse = {
  ok(): boolean;
  status(): number;
  json(): Promise<unknown>;
};

test.describe.serial("synthetic real customer journeys", () => {
  test.setTimeout(600_000);
  test.use({ extraHTTPHeaders: { Connection: "close" } });

  test("founder, compliance, supplier, analyst, and admin workflows run end to end", async ({ page }) => {
    const id = Date.now();
    const email = `mira.founder.${id}@example.com`;

    await page.goto(`/signup?email=${encodeURIComponent(email)}`, { waitUntil: "domcontentloaded" });
    await page.locator('input[name="name"]').fill("Mira Iyer");
    await page.locator('input[name="password"]').fill("EvidencePass123!");
    await page.locator('input[name="company"]').fill(`Verdant Origin Exports ${id}`);
    await page.locator('input[name="commodity"]').fill("Coffee");
    await page.locator('input[name="region"]').fill("India, EU, Singapore");
    await page.getByRole("button", { name: "Create Workspace" }).click();
    await page.waitForURL(/\/onboarding/, { timeout: 60_000 });

    await page.locator('input[name="workspace"]').fill(`Verdant Origin Exports ${id}`);
    await page.locator('input[name="commodity"]').fill("Coffee and cocoa");
    await page.locator('input[name="originCountries"]').fill("India, Vietnam, EU buyers");
    await page.locator('input[name="targetRegulation"]').fill("EUDR, Scope 3, regenerative MRV");
    await page.getByRole("button", { name: "Enter Workspace" }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
    await expect(page.getByRole("heading", { name: /Market access/ })).toBeVisible({ timeout: 60_000 });

    const supplier = await expectJsonOk(
      await page.request.post("/api/suppliers", {
        data: { name: "Verdant Origin Cooperative", country: "India", commodity: "Coffee" },
        timeout: apiTimeout,
      }),
      "supplier creation",
    ) as { supplier: { id: string; name: string } };

    const importedSuppliers = await expectJsonOk(
      await page.request.post("/api/imports/suppliers/csv", {
        headers: { "content-type": "text/csv" },
        data: [
          "name,country,commodity",
          `Kodagu Smallholders ${id},India,Coffee`,
          `Coorg Estate Group ${id},India,Coffee`,
        ].join("\n"),
        timeout: apiTimeout,
      }),
      "bulk supplier CSV import",
    ) as { created: Array<{ id: string; name: string }>; errors: unknown[] };
    expect(importedSuppliers.created).toHaveLength(2);
    expect(importedSuppliers.errors).toHaveLength(0);

    const plot = await expectJsonOk(
      await page.request.post("/api/plots", {
        data: {
          supplierId: supplier.supplier.id,
          crop: "Coffee",
          latitude: 12.4244,
          longitude: 75.7382,
          hectares: 42.7,
          deforestationRisk: "Medium",
          evidenceStatus: "Boundary review",
        },
        timeout: apiTimeout,
      }),
      "plot creation",
    ) as { plot: { id: string; supplierId: string } };

    const signed = await expectJsonOk(
      await page.request.post("/api/uploads/sign", {
        data: {
          files: [{ name: "verdant-origin-evidence.txt", type: "text/plain", size: Buffer.byteLength(evidenceText) }],
        },
        timeout: apiTimeout,
      }),
      "signed upload",
    ) as { uploads: Array<{ key: string; method: string; url: string; headers: Record<string, string> }> };

    const upload = signed.uploads[0];
    const put = await page.request.fetch(upload.url, {
      method: upload.method,
      headers: upload.headers,
      data: evidenceText,
      timeout: apiTimeout,
    });
    expect([200, 201, 204], `signed upload PUT: ${put.status()}`).toContain(put.status());

    const evidence = await expectJsonOk(
      await page.request.post("/api/evidence", {
        data: {
          title: "Verdant Origin EUDR lot file",
          type: "EUDR evidence pack",
          supplierId: supplier.supplier.id,
          storageKey: upload.key,
          rawText: evidenceText,
        },
        timeout: apiTimeout,
      }),
      "evidence creation",
    ) as { document: { id: string; title: string } };

    const extractionResponse = await page.request.post("/api/ai/extract", {
      data: { text: evidenceText },
      timeout: apiTimeout,
    });
    const aiProviderAvailable = extractionResponse.ok();
    if (aiProviderAvailable) {
      const extraction = await expectJsonOk(
        extractionResponse,
        "synchronous AI extraction",
      ) as { documentId: string; confidence: number; summary: string };
      expect(extraction.documentId).toBeTruthy();
      expect(extraction.confidence).toBeGreaterThan(0);
      expect(extraction.summary.length).toBeGreaterThan(20);
    } else {
      const blocked = await extractionResponse.json() as { error?: string; providerCode?: string };
      expect(extractionResponse.status(), JSON.stringify(blocked)).toBe(503);
      expect(blocked.providerCode).toBeTruthy();
    }

    const queueResponse = await page.request.post("/api/ai/jobs", {
      data: { text: `${evidenceText}\nAsync queue validation ${id}.` },
      timeout: apiTimeout,
    });
    if (queueResponse.ok()) {
      const queued = await expectJsonOk(
        queueResponse,
        "async AI queue",
      ) as { job: { id: string; status: string } };
      expect(queued.job.id).toBeTruthy();
      expect(["queued", "completed"]).toContain(queued.job.status);
    } else {
      const blocked = await queueResponse.json() as { error?: string; providerCode?: string };
      expect(queueResponse.status(), JSON.stringify(blocked)).toBe(503);
      expect(blocked.providerCode).toBeTruthy();
    }

    const searchResponse = await page.request.post("/api/search/semantic", {
      data: { query: "legality declaration and no deforestation evidence for Verdant Origin" },
      timeout: apiTimeout,
    });
    if (searchResponse.ok()) {
      const search = await expectJsonOk(
        searchResponse,
        "semantic search",
      ) as { results: Array<{ documentId: string; score: number }>; embeddingMode: string };
      expect(search.results.length).toBeGreaterThan(0);
    } else {
      const blocked = await searchResponse.json() as { error?: string; providerCode?: string };
      expect(searchResponse.status(), JSON.stringify(blocked)).toBe(503);
      expect(blocked.providerCode).toBeTruthy();
    }

    const token = await expectJsonOk(
      await page.request.post("/api/developers/tokens", {
        data: { name: "ERP audit sync" },
        timeout: apiTimeout,
      }),
      "API token creation",
    ) as { secret: string; token: { scopes: string[] } };
    expect(token.secret.startsWith("tvyr_live_")).toBeTruthy();
    expect(token.token.scopes).toContain("evidence:read");
    expect(token.token.scopes).toContain("plots:read");
    expect(token.token.scopes).toContain("reports:read");

    const unauthenticatedSuppliers = await page.request.get("/api/v1/suppliers", { timeout: apiTimeout });
    expect(unauthenticatedSuppliers.status()).toBe(401);

    const integrationHeaders = { Authorization: `Bearer ${token.secret}` };
    const publicSuppliers = await expectJsonOk(
      await page.request.get("/api/v1/suppliers", {
        headers: integrationHeaders,
        timeout: apiTimeout,
      }),
      "API token supplier read",
    ) as { suppliers: Array<{ id: string; name: string }> };
    expect(publicSuppliers.suppliers.some((item) => item.id === supplier.supplier.id)).toBeTruthy();

    const publicEvidence = await expectJsonOk(
      await page.request.get("/api/v1/evidence", {
        headers: integrationHeaders,
        timeout: apiTimeout,
      }),
      "API token evidence read",
    ) as { documents: Array<{ id: string; title: string }> };
    expect(publicEvidence.documents.some((item) => item.id === evidence.document.id)).toBeTruthy();

    const publicPlots = await expectJsonOk(
      await page.request.get("/api/v1/plots", {
        headers: integrationHeaders,
        timeout: apiTimeout,
      }),
      "API token plot read",
    ) as { plots: Array<{ id: string; supplierId: string }> };
    expect(publicPlots.plots.some((item) => item.id === plot.plot.id)).toBeTruthy();

    const webhook = await expectJsonOk(
      await page.request.post("/api/developers/webhooks", {
        data: { url: `https://example.com/terravyr/${id}`, events: ["evidence.extracted", "report.exported"] },
        timeout: apiTimeout,
      }),
      "webhook creation",
    ) as { webhook: { status: string } };
    expect(webhook.webhook.status).toContain("Pending");

    const invite = await page.request.post("/api/invites", {
      data: { email: `analyst.${id}@example.com`, role: "ANALYST" },
      timeout: apiTimeout,
    });
    expect([201, 202], `invite response: ${invite.status()} ${await invite.text()}`).toContain(invite.status());

    const auditPack = await expectJsonOk(
      await page.request.get("/api/exports/audit-pack", { timeout: apiTimeout }),
      "audit-pack export",
    ) as { reportId: string; suppliers: unknown[]; plots: unknown[]; documents: unknown[] };
    expect(auditPack.reportId).toBeTruthy();
    expect(auditPack.suppliers.length).toBeGreaterThan(0);
    expect(auditPack.plots.length).toBeGreaterThan(0);
    expect(auditPack.documents.length).toBeGreaterThan(0);

    const publicReports = await expectJsonOk(
      await page.request.get("/api/v1/reports", {
        headers: integrationHeaders,
        timeout: apiTimeout,
      }),
      "API token report read",
    ) as { reports: Array<{ id: string; title: string; type: string }> };
    expect(publicReports.reports.some((item) => item.id === auditPack.reportId)).toBeTruthy();

    const publicAuditPack = await expectJsonOk(
      await page.request.get("/api/v1/audit-pack/latest", {
        headers: integrationHeaders,
        timeout: apiTimeout,
      }),
      "API token latest audit pack read",
    ) as { reportId: string; suppliers: unknown[]; plots: unknown[]; documents: unknown[] };
    expect(publicAuditPack.reportId).toBe(auditPack.reportId);
    expect(publicAuditPack.suppliers.length).toBeGreaterThanOrEqual(3);

    const pilotDashboard = await expectJsonOk(
      await page.request.get("/api/pilot/success-dashboard", { timeout: apiTimeout }),
      "pilot success dashboard",
    ) as {
      metrics: {
        suppliersOnboarded: number;
        plotsOnboarded: number;
        evidenceUploaded: number;
        auditPacksGenerated: number;
      };
    };
    expect(pilotDashboard.metrics.suppliersOnboarded).toBeGreaterThanOrEqual(3);
    expect(pilotDashboard.metrics.plotsOnboarded).toBeGreaterThanOrEqual(1);
    expect(pilotDashboard.metrics.evidenceUploaded).toBeGreaterThanOrEqual(1);
    expect(pilotDashboard.metrics.auditPacksGenerated).toBeGreaterThanOrEqual(1);

    const reviewPacket = await expectJsonOk(
      await page.request.post("/api/collaboration/review-packets", {
        data: {
          reportId: auditPack.reportId,
          audienceRole: "buyer",
          recipientEmail: `buyer.${id}@example.com`,
          title: "EU buyer readiness review",
        },
        timeout: apiTimeout,
      }),
      "buyer review packet creation",
    ) as { reviewPath: string; packet: { id: string; status: string; audienceRole: string } };
    expect(reviewPacket.packet.status).toBe("active");
    expect(reviewPacket.packet.audienceRole).toBe("buyer");

    const buyerReview = await expectJsonOk(
      await page.request.get(reviewPacket.reviewPath, { timeout: apiTimeout }),
      "buyer review packet read",
    ) as { reportId: string; suppliers: unknown[]; documents: unknown[] };
    expect(buyerReview.reportId).toBe(auditPack.reportId);
    expect(buyerReview.suppliers.length).toBeGreaterThanOrEqual(3);
    expect(buyerReview.documents.length).toBeGreaterThanOrEqual(1);

    const buyerDecision = await expectJsonOk(
      await page.request.post(`${reviewPacket.reviewPath}/decision`, {
        data: { decision: "approved_with_notes", notes: "Buyer reviewed the pilot audit pack sample." },
        timeout: apiTimeout,
      }),
      "buyer review decision",
    ) as { packet: { reviewStatus: string; decision: string } };
    expect(buyerDecision.packet.reviewStatus).toBe("submitted");
    expect(buyerDecision.packet.decision).toBe("approved_with_notes");

    const portalBeforeStripeCustomer = await page.request.post("/api/billing/portal", { timeout: apiTimeout });
    expect(portalBeforeStripeCustomer.status()).toBe(409);

    for (const provider of ["stripe", "razorpay", "paypal"] as const) {
      const checkout = await expectJsonOk(
        await page.request.post("/api/billing/checkout", {
          data: { planId: provider === "stripe" ? "starter" : provider === "razorpay" ? "growth" : "scale", provider },
          timeout: apiTimeout,
        }),
        `${provider} checkout`,
      ) as { provider: string; url?: string; checkout?: { subscription_id?: string } };
      expect(checkout.provider).toBe(provider);
      if (provider === "razorpay") expect(checkout.checkout?.subscription_id).toBeTruthy();
      else expect(checkout.url?.startsWith("https://")).toBeTruthy();
    }

    for (const route of [
      "/suppliers",
      "/plots",
      "/evidence",
      "/reports",
      "/billing",
      "/settings",
      "/developers",
      "/intelligence",
      "/account",
      "/profile",
      "/workspace",
      "/members",
      "/notifications",
      "/account/security",
    ]) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(response?.status(), route).toBeLessThan(500);
      await expect(page.locator("body")).toContainText("Terravyr");
    }
  });

  test("concurrent customer surge keeps auth, database, rate limits, and health stable", async ({ request }) => {
    const id = Date.now();
    const contexts = await Promise.all(
      [0, 1, 2].map((index) =>
        playwrightRequest.newContext({
          baseURL: localBaseURL,
          extraHTTPHeaders: { "x-forwarded-for": `203.0.113.${20 + index}` },
        }),
      ),
    );

    try {
      await Promise.all(
        contexts.map(async (context, index) => {
          const signup = await context.post("/api/auth/signup", {
            multipart: {
              name: `Operator ${index}`,
              email: `operator.${id}.${index}@example.com`,
              password: "EvidencePass123!",
              company: `Concurrent Corridor ${id}-${index}`,
              commodity: index === 0 ? "Coffee" : index === 1 ? "Cocoa" : "Rubber",
              region: "India, EU, LATAM",
            },
            maxRedirects: 0,
            timeout: apiTimeout,
          });
          expect([303, 409], `signup ${index}: ${signup.status()} ${await signup.text()}`).toContain(signup.status());

          const supplierWrites = await Promise.all(
            Array.from({ length: 4 }, (_, supplierIndex) =>
              context.post("/api/suppliers", {
                data: {
                  name: `Surge Supplier ${index}-${supplierIndex}-${id}`,
                  country: supplierIndex % 2 ? "India" : "Vietnam",
                  commodity: supplierIndex % 2 ? "Coffee" : "Cocoa",
                },
                timeout: apiTimeout,
              }),
            ),
          );
          for (const response of supplierWrites) expect(response.status()).toBe(201);
        }),
      );

      const healthResponses = await Promise.all(Array.from({ length: 12 }, () => request.get("/api/health", { timeout: apiTimeout })));
      for (const response of healthResponses) expect([200, 503]).toContain(response.status());
      expect(healthResponses.filter((response) => response.status() === 200).length).toBeGreaterThan(0);
    } finally {
      await Promise.all(contexts.map((context) => context.dispose()));
    }
  });
});
