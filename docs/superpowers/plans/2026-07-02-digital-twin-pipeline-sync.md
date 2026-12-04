# Digital Twin Pipeline Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `scripts/blender/build_twin.py` the only authoritative campus-definition pipeline, prove Dashboard and Risk always render the latest exported `public/terravyr_twin.glb`, and freeze Districts 1–5 before continuing with District 6.

**Architecture:** The Blender generator authors the campus and exports one GLB artifact. `IndustrialModelScene.tsx` stays a pure runtime viewer that only loads the exported GLB, plays baked animations, frames the camera, and renders effects. Any duplicate handcrafted campus logic in React is removed after confirming it is unused and after synchronization proof passes.

**Tech Stack:** Blender Python, GLB/Draco export, Next.js, React, React Three Fiber, drei, Playwright, ripgrep-based code search.

---

### Task 1: Remove Duplicate Campus Runtime

**Files:**
- Modify: `e:\Projects\TERRA - Starter\components\saas\IndustrialEcosystemScene.tsx`
- Test: `e:\Projects\TERRA - Starter\components\saas\IndustrialModelScene.tsx`

- [ ] **Step 1: Write the failing test**

There is no direct automated test for this wrapper decision, so define the failure as architectural drift discovered by search:

```text
FAIL if any active route imports IndustrialEcosystemScene or if IndustrialEcosystemScene still contains campus layout code after cutover.
```

- [ ] **Step 2: Run search to verify current failure surface**

Run:

```bash
rg -n "IndustrialEcosystemScene" e:\Projects\TERRA - Starter
```

Expected:

```text
Only the file itself and comment references remain; no active imports should appear.
```

- [ ] **Step 3: Replace the duplicate implementation with a thin compatibility wrapper**

```tsx
"use client";

import { IndustrialModelScene } from "@/components/saas/IndustrialModelScene";

export type EcoNode = {
  id: string;
  name: string;
  country: string;
  commodity: string;
  tier: string;
  score: number;
  evidence: number;
  detail?: string;
};

type Variant = "dashboard" | "risk";

export function IndustrialEcosystemScene(_: {
  nodes: EcoNode[];
  variant?: Variant;
  onHoverNode?: (n: EcoNode | null) => void;
  onSelectNode?: (n: EcoNode) => void;
}) {
  return <IndustrialModelScene />;
}
```

- [ ] **Step 4: Run search to verify duplicate campus logic is gone**

Run:

```bash
rg -n "RoadRing|AccessRoads|Facility\\(|Agents\\(|Trucks\\(|Vehicles\\(" e:\Projects\TERRA - Starter\components\saas\IndustrialEcosystemScene.tsx
```

Expected:

```text
No matches.
```

- [ ] **Step 5: Commit**

```bash
git add e:\Projects\TERRA - Starter\components\saas\IndustrialEcosystemScene.tsx
git commit -m "refactor: collapse legacy twin scene to compatibility wrapper"
```

### Task 2: Add Export And Sync Verification Workflow

**Files:**
- Modify: `e:\Projects\TERRA - Starter\scripts\blender\build_twin.py`
- Create: `e:\Projects\TERRA - Starter\scripts\verify-twin-sync.mjs`
- Test: `e:\Projects\TERRA - Starter\scripts\_qa_twin.mjs`

- [ ] **Step 1: Write the failing verification contract**

```text
FAIL if a temporary marker added in Blender export does not appear on both Dashboard and Risk, or if it remains after removal and re-export.
```

- [ ] **Step 2: Add a temporary marker hook to the Blender generator**

```python
SYNC_MARKER = os.environ.get("TWIN_SYNC_MARKER", "").strip().lower() in {"1", "true", "yes"}

def build_sync_marker():
    if not SYNC_MARKER:
        return
    marker = box(
        "SyncProofMarker",
        (8, 8, 8),
        (170, -142, 0.7),
        flat("sync_marker_magenta", (1.0, 0.0, 0.85), 0.0, 0.35, emission=(1.0, 0.0, 0.85, 5.0)),
        "Props",
    )
    marker["sync_marker"] = True
```

- [ ] **Step 3: Call the marker builder before export**

```python
build_sync_marker()
print("BUILD: sync marker", "enabled" if SYNC_MARKER else "disabled")
```

- [ ] **Step 4: Create a sync verification script**

```js
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = "http://localhost:3000";
const OUT = path.join(process.cwd(), "scripts", "_qa_shots", "sync-proof");
fs.mkdirSync(OUT, { recursive: true });

async function capture(page, route, file) {
  await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("canvas", { timeout: 40000 });
  await page.waitForTimeout(22000);
  await page.screenshot({ path: path.join(OUT, file), fullPage: true });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error" || msg.type() === "warning") errors.push(`[${msg.type()}] ${msg.text()}`);
});
page.on("pageerror", (err) => errors.push(String(err)));

await page.goto(`${BASE}/signin`, { waitUntil: "domcontentloaded" });
await page.fill('input[name="email"]', "admin@forestguardsolutions.io");
await page.fill('input[name="password"]', "SecurePass2026!");
await Promise.all([
  page.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}),
  page.click('button:has-text("Sign In")'),
]);

await capture(page, "/dashboard", "dashboard-sync.png");
await capture(page, "/risk", "risk-sync.png");

console.log("SYNC_ERRORS", [...new Set(errors)]);
await browser.close();
```

- [ ] **Step 5: Run verification once with marker enabled and once disabled**

Run:

```bash
$env:TWIN_SYNC_MARKER="1"; blender -b --factory-startup --python scripts/blender/build_twin.py -- public/terravyr_twin.glb
node scripts/verify-twin-sync.mjs
Remove-Item Env:TWIN_SYNC_MARKER
blender -b --factory-startup --python scripts/blender/build_twin.py -- public/terravyr_twin.glb
node scripts/verify-twin-sync.mjs
```

Expected:

```text
First pass shows the marker in both routes; second pass shows it absent in both routes; SYNC_ERRORS is empty or only known benign warnings.
```

- [ ] **Step 6: Commit**

```bash
git add e:\Projects\TERRA - Starter\scripts\blender\build_twin.py e:\Projects\TERRA - Starter\scripts\verify-twin-sync.mjs
git commit -m "feat: add digital twin synchronization proof workflow"
```

### Task 3: Validate Runtime Uses Latest GLB

**Files:**
- Modify: `e:\Projects\TERRA - Starter\components\saas\IndustrialModelScene.tsx`
- Test: `e:\Projects\TERRA - Starter\scripts\verify-twin-sync.mjs`

- [ ] **Step 1: Write the failing cache contract**

```text
FAIL if the app keeps showing a stale GLB after re-export because of a mismatched path, stale preload, or immutable cache behavior during local verification.
```

- [ ] **Step 2: Make the GLB path single-sourced and cache-aware**

```tsx
const MODEL = "/terravyr_twin.glb";
const DRACO = "/draco/";
```

Keep one canonical path and do not introduce any alternate asset names or query mismatches.

- [ ] **Step 3: Add a small development-only cache-busting escape hatch if needed**

```tsx
const MODEL_URL =
  process.env.NODE_ENV === "development" && typeof window !== "undefined"
    ? `${MODEL}?v=${window.__TERRAVYR_TWIN_VERSION__ ?? "dev"}`
    : MODEL;
```

Use this only if verification reveals actual local stale caching.

- [ ] **Step 4: Re-run sync proof and keep the implementation minimal**

Run:

```bash
node scripts/verify-twin-sync.mjs
```

Expected:

```text
Dashboard and Risk both show the current export with no stale artifact behavior.
```

- [ ] **Step 5: Commit**

```bash
git add e:\Projects\TERRA - Starter\components\saas\IndustrialModelScene.tsx
git commit -m "fix: harden twin viewer against stale local assets"
```

### Task 4: Freeze Districts 1–5 Baseline

**Files:**
- Modify: `e:\Projects\TERRA - Starter\scripts\blender\build_twin.py`
- Test: `e:\Projects\TERRA - Starter\scripts\verify-twin-sync.mjs`

- [ ] **Step 1: Define the baseline verification contract**

```text
FAIL if Districts 1–5 visible in the synchronized runtime do not match the Blender-authored scene, or if Districts 4–5 would be rebuilt unnecessarily.
```

- [ ] **Step 2: Export the clean baseline**

Run:

```bash
blender -b --factory-startup --python scripts/blender/build_twin.py -- public/terravyr_twin.glb
```

Expected:

```text
EXPORT_OK public/terravyr_twin.glb
```

- [ ] **Step 3: Launch the app and capture both routes**

Run:

```bash
npm run dev
node scripts/verify-twin-sync.mjs
```

Expected:

```text
Dashboard and Risk render the same exported twin with animations and no console errors.
```

- [ ] **Step 4: Visually inspect Districts 1–5 in the captured images**

Checklist:

```text
District 1 container terminal present
District 2 manufacturing present
District 3 warehouse campus present
District 4 rail terminal present
District 5 utilities campus present
```

- [ ] **Step 5: Commit**

```bash
git add e:\Projects\TERRA - Starter\scripts\_qa_shots
git commit -m "test: capture synchronized districts 1-5 baseline"
```

### Task 5: Continue District-By-District Authoring In Blender Only

**Files:**
- Modify: `e:\Projects\TERRA - Starter\scripts\blender\build_twin.py`
- Test: `e:\Projects\TERRA - Starter\scripts\verify-twin-sync.mjs`

- [ ] **Step 1: Write the failing district contract**

```text
FAIL if District 6 or later is authored outside Blender, or if worker placement is introduced in React instead of the export pipeline.
```

- [ ] **Step 2: Keep new district work and worker placement only in build_twin.py**

```python
# New districts and worker placement must be authored here only.
# Runtime scene code must remain a pure viewer.
```

- [ ] **Step 3: After each district export, run the validation loop**

Run:

```bash
blender -b --factory-startup --python scripts/blender/build_twin.py -- public/terravyr_twin.glb
node scripts/verify-twin-sync.mjs
```

Checklist:

```text
Dashboard latest GLB
Risk latest GLB
Animations correct
No console errors
No duplicate geometry
No stale assets
No floating or clipped objects
Worker placement correct
District layout matches Blender source
```

- [ ] **Step 4: Commit**

```bash
git add e:\Projects\TERRA - Starter\scripts\blender\build_twin.py
git commit -m "feat: continue authoritative blender-only district authoring"
```
