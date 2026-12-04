import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const OUT = path.join(process.cwd(), "scripts", "_qa_shots", "sync-proof");
const BASE = "http://localhost:3000";

fs.mkdirSync(OUT, { recursive: true });

async function signIn(page) {
  await page.goto(`${BASE}/signin`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "admin@forestguardsolutions.io");
  await page.fill('input[name="password"]', "SecurePass2026!");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}),
    page.click('button:has-text("Sign In")'),
  ]);
  await page.waitForTimeout(2500);
}

async function captureRoute(page, route, fileName) {
  await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("canvas", { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(22000);
  const canvases = await page.$$("canvas");
  let chosen = null;
  let area = 0;
  for (const canvas of canvases) {
    const box = await canvas.boundingBox();
    if (!box) continue;
    const nextArea = box.width * box.height;
    if (nextArea > area) {
      area = nextArea;
      chosen = canvas;
    }
  }
  if (chosen) {
    await chosen.screenshot({ path: path.join(OUT, fileName) });
    return;
  }
  await page.screenshot({ path: path.join(OUT, fileName), fullPage: true });
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];

  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      errors.push(`[${msg.type()}] ${msg.text().slice(0, 240)}`);
    }
  });
  page.on("pageerror", (error) => {
    errors.push(String(error).slice(0, 240));
  });

  await signIn(page);
  await captureRoute(page, "/dashboard", "dashboard-sync.png");
  await captureRoute(page, "/risk", "risk-sync.png");

  const uniqueErrors = [...new Set(errors)];
  console.log("SYNC_PROOF_OUT", OUT);
  console.log("SYNC_ERRORS", uniqueErrors.length ? uniqueErrors : "none");

  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
