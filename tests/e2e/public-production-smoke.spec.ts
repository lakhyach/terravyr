import { expect, test } from "@playwright/test";

const publicRoutes = [
  "/",
  "/about",
  "/blog",
  "/careers",
  "/case-studies",
  "/changelog",
  "/contact",
  "/customers",
  "/demo",
  "/docs",
  "/docs/api",
  "/enterprise",
  "/help",
  "/integrations",
  "/journal",
  "/pricing",
  "/privacy",
  "/resources",
  "/roadmap",
  "/search?q=EUDR",
  "/security",
  "/services",
  "/solutions",
  "/solutions/eudr-compliance-software",
  "/solutions/climate-infrastructure-software",
  "/signin",
  "/signup?email=qa%40example.com",
  "/status",
  "/support",
  "/terms",
  "/trust",
];

test.describe("public production smoke", () => {
  for (const route of publicRoutes) {
    test(`${route} renders without dead anchors`, async ({ page }) => {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(response?.status(), route).toBeLessThan(500);
      await expect(page.locator("body")).toContainText("Terravyr");
      await expect(page.locator('a[href="#"]')).toHaveCount(0);
    });
  }

  test("signup carries captured email into workspace creation", async ({ page }) => {
    await page.goto("/signup?email=qa%40example.com", { waitUntil: "domcontentloaded" });
    await expect(page.locator('input[name="email"]')).toHaveValue("qa@example.com");
  });

  test("trust request rejects invalid email instead of false success", async ({ request }) => {
    const response = await request.post("/api/trust/security-pack", {
      data: { email: "not-an-email" },
    });
    expect(response.status()).toBe(422);
  });

  test("health endpoint returns structured provider state", async ({ request }) => {
    const response = await request.get("/api/health");
    expect([200, 503]).toContain(response.status());
    const body = await response.json();
    expect(body).toHaveProperty("checks");
    expect(body.checks).toHaveProperty("database");
    expect(body.checks).toHaveProperty("stripe");
  });
});
