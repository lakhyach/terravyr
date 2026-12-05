import { expect, test } from "@playwright/test";

const internalRouteOkStatuses = new Set([200, 303, 307, 308]);
const protectedRoutes = new Set([
  "/account",
  "/account/security",
  "/activity",
  "/admin",
  "/billing",
  "/dashboard",
  "/developers",
  "/evidence",
  "/intelligence",
  "/members",
  "/notifications",
  "/onboarding",
  "/plots",
  "/profile",
  "/reports",
  "/settings",
  "/suppliers",
  "/workspace",
]);

async function dismissCookieBanner(page: import("@playwright/test").Page) {
  const rejectButton = page.getByRole("button", { name: "Reject non-essential" });
  if (await rejectButton.isVisible().catch(() => false)) {
    await rejectButton.click();
  }
}

test.describe("navigation connectivity", () => {
  test("public page clickable surfaces route to real destinations", async ({ page }) => {
    test.setTimeout(120_000);
    // `/` is intentionally reserved for workspace sign-in; use the public
    // overview page to audit the marketing navigation and its destinations.
    await page.goto("/about", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    for (let y = 0; y <= 9000; y += 900) {
      await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
      await page.waitForTimeout(60);
    }
    await page.evaluate(() => window.scrollTo(0, 0));

    const audit = await page.evaluate(() => {
      const visible = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const interactive = [...document.querySelectorAll("a,button,[role='button'],input[type='submit'],.cursor-pointer")]
        .filter(visible)
        .map((element) => ({
          tag: element.tagName.toLowerCase(),
          href: element.getAttribute("href"),
          text: (element.textContent || element.getAttribute("aria-label") || element.getAttribute("alt") || "")
            .replace(/\s+/g, " ")
            .trim(),
          isNestedInControl: Boolean(element.closest("a,button,[role='button'],label")),
          isPointerNonControl:
            getComputedStyle(element).cursor === "pointer" &&
            !["a", "button", "input"].includes(element.tagName.toLowerCase()) &&
            element.getAttribute("role") !== "button",
        }));

      return {
        overflow: Math.max(0, document.body.scrollWidth - window.innerWidth),
        deadAnchors: interactive.filter((item) => item.tag === "a" && (!item.href || item.href === "#")),
        orphanPointerSurfaces: interactive.filter((item) => item.isPointerNonControl && !item.isNestedInControl),
        anchors: interactive.filter((item) => item.tag === "a" && item.href),
      };
    });

    expect(audit.overflow).toBeLessThanOrEqual(2);
    expect(audit.deadAnchors).toEqual([]);
    expect(audit.orphanPointerSurfaces).toEqual([]);

    const uniqueAnchors = [...new Map(audit.anchors.map((anchor) => [anchor.href, anchor])).values()];
    const destinationFailures: string[] = [];
    await Promise.all(uniqueAnchors.map(async (anchor) => {
      const href = anchor.href!;
      if (href.startsWith("mailto:")) return;
      if (href.startsWith("#")) {
        await expect(page.locator(href), `hash target ${href}`).toHaveCount(1);
        return;
      }
      if (/^https?:\/\//.test(href)) return;
      if (protectedRoutes.has(href.split("?")[0])) return;
      const response = await page.request.get(href, { maxRedirects: 0, timeout: 20_000 });
      if (!internalRouteOkStatuses.has(response.status())) destinationFailures.push(`${href} returned ${response.status()}`);
    }));
    expect(destinationFailures).toEqual([]);

    const siteNavigation = page.locator("header nav");
    await expect(siteNavigation.getByRole("link", { name: "Workflow scenarios" })).toHaveAttribute("href", "/case-studies");
    await expect(siteNavigation.getByRole("link", { name: "Product notes" })).toHaveAttribute("href", "/docs");
    await expect(siteNavigation.getByRole("link", { name: "Source" })).toHaveAttribute("href", "https://github.com/lakhyach/terravyr");
    await siteNavigation.getByRole("link", { name: "Workflow scenarios" }).click();
    await page.waitForURL(/\/case-studies$/);
  });

  test("dashboard metric cards and mobile nav connect to product workflows", async ({ page }) => {
    test.setTimeout(180_000);
    page.setDefaultNavigationTimeout(120_000);
    const id = Date.now();
    const signup = await page.request.post("/api/auth/signup", {
      multipart: {
        name: "Navigation Operator",
        email: `navigation.operator.${id}@example.com`,
        password: "EvidencePass123!",
        company: `Navigation Corridor ${id}`,
        commodity: "Coffee",
        region: "India, EU",
      },
      maxRedirects: 0,
    });
    expect([303, 409]).toContain(signup.status());

    await page.goto("/dashboard", { waitUntil: "domcontentloaded", timeout: 120_000 });
    await dismissCookieBanner(page);
    await expect(page.locator("body")).toContainText("Your supplier evidence workspace.");

    await expect(page.getByRole("link", { name: /Evidence readiness/i })).toHaveAttribute("href", "/evidence");
    await expect(page.getByRole("link", { name: /Mapped hectares/i })).toHaveAttribute("href", "/plots");
    await expect(page.getByRole("link", { name: /Supplier records/i })).toHaveAttribute("href", "/suppliers");
    await expect(page.getByRole("link", { name: /Audit packs/i })).toHaveAttribute("href", "/reports");

    await page.getByRole("link", { name: /Supplier records/i }).click();
    await page.waitForURL(/\/suppliers$/, { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText("Supplier graph");

    await page.goto("/dashboard", { waitUntil: "domcontentloaded", timeout: 120_000 });
    await Promise.all([
      page.waitForURL(/\/reports$/, { waitUntil: "domcontentloaded" }),
      page.getByRole("link", { name: /Audit packs/i }).click(),
    ]);
    await expect(page.locator("body")).toContainText("Audit packs");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded", timeout: 120_000 });
    await expect(page.getByRole("link", { name: "Suppliers", exact: true })).toBeVisible();
    await Promise.all([
      page.waitForURL(/\/evidence$/, { waitUntil: "domcontentloaded" }),
      page.getByRole("link", { name: "Evidence", exact: true }).click(),
    ]);
    await expect(page.locator("body")).toContainText("Evidence");
  });
});
