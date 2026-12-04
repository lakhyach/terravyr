import { expect, test } from "@playwright/test";

test.describe("self-guided portfolio sandbox", () => {
  test("completes a synthetic evidence review without sending visitor data", async ({ page }) => {
    const apiRequests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
    });

    await page.goto("/demo", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Try the evidence review flow." })).toBeVisible();
    await expect(page.getByRole("note")).toContainText("does not call a server");

    const downloadButton = page.getByRole("button", { name: "Download draft" });
    await expect(downloadButton).toBeDisabled();
    await page.getByRole("button", { name: "Simulate extraction" }).click();
    await expect(page.getByText("Simulated suggestion")).toBeVisible();
    await expect(page.getByText(/Supplier: Riverbend Estates/)).toBeVisible();
    await page.getByRole("button", { name: "Approve sample" }).click();
    await expect(downloadButton).toBeEnabled();

    const downloadPromise = page.waitForEvent("download");
    await downloadButton.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("terravyr-illustrative-review-draft.json");
    await expect(page.getByText("This sample was not sent to Terravyr or saved online.")).toBeVisible();
    expect(apiRequests).toEqual([]);

    await page.getByRole("button", { name: "Reset sample" }).click();
    await expect(page.getByRole("button", { name: "Download draft" })).toBeDisabled();
    await expect(page.getByText("Waiting for review")).toBeVisible();
  });
});
