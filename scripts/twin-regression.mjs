import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const baseUrl = process.env.TWIN_REGRESSION_URL ?? "http://localhost:3000/debug/twin-next";
const outDir = path.resolve("test-results/twin-regression");
const manifestPath = path.resolve("public/terravyr_twin_next.manifest.json");
const requiredViews = ["hero", "manufacturing", "port", "rail", "operations"];

async function main() {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const missing = requiredViews.filter((view) => !manifest.cameras?.[view]);
  if (missing.length) {
    throw new Error(`Manifest missing camera presets: ${missing.join(", ")}`);
  }

  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    window.localStorage.setItem("terravyr_cookie_consent", "essential");
  });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(outDir, "next-hero.png"), fullPage: false });
  await browser.close();

  await writeFile(
    path.join(outDir, "summary.json"),
    JSON.stringify(
      {
        url: baseUrl,
        manifest: "public/terravyr_twin_next.manifest.json",
        requiredViews,
        captured: ["next-hero.png"],
        status: "captured",
      },
      null,
      2,
    ),
  );
  console.log(`TWIN_REGRESSION_CAPTURED ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
