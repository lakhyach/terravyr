import { expect, test } from "@playwright/test";

test.describe("SEO and AI discovery surfaces", () => {
  test("home page exposes structured data for organization, site search, and SaaS product", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const jsonLd = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
      scripts.map((script) => JSON.parse(script.textContent || "{}")),
    );

    expect(jsonLd.some((item) => item["@type"] === "Organization" && item.name === "Terravyr")).toBeTruthy();
    expect(jsonLd.some((item) => item["@type"] === "WebSite" && item.potentialAction?.["@type"] === "SearchAction")).toBeTruthy();
    expect(jsonLd.some((item) => item["@type"] === "SoftwareApplication" && item.name === "Terravyr")).toBeTruthy();
  });

  test("sitemap, robots, manifest, and AI answer files are crawlable", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain("https://terravyr-showcase.vercel.app/solutions/eudr-compliance-software");
    expect(sitemapText).toContain("https://terravyr-showcase.vercel.app/llms.txt");
    expect(sitemapText).toContain("https://terravyr-showcase.vercel.app/ai.txt");

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain("Sitemap: https://terravyr-showcase.vercel.app/sitemap.xml");
    expect(robotsText).toContain("Disallow: /api");

    const manifest = await request.get("/manifest.webmanifest");
    expect(manifest.status()).toBe(200);
    const manifestBody = await manifest.json();
    expect(manifestBody.name).toBe("Terravyr");

    const llms = await request.get("/llms.txt");
    expect(llms.status()).toBe(200);
    const llmsText = await llms.text();
    expect(llmsText).toContain("Supplier evidence workspace for agri-food supply chains.");
    expect(llmsText).toContain("not a certified compliance service");

    const ai = await request.get("/ai.txt");
    expect(ai.status()).toBe(200);
    expect(await ai.text()).toContain("Terravyr AI Search Brief");
  });

  test("solution pages connect to signup, contact, and FAQ structured data", async ({ page }) => {
    await page.goto("/solutions/ai-evidence-extraction", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText("AI evidence extraction");
    await expect(page.getByRole("link", { name: /Start workspace/i })).toHaveAttribute(
      "href",
      "/signup?intent=ai-evidence-extraction",
    );
    await expect(page.getByRole("link", { name: /Talk to our team/i })).toHaveAttribute(
      "href",
      "/contact?intent=ai-evidence-extraction",
    );

    const jsonLd = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
      scripts.map((script) => JSON.parse(script.textContent || "{}")).flat(),
    );
    expect(jsonLd.some((item) => item["@type"] === "FAQPage")).toBeTruthy();
  });
});
