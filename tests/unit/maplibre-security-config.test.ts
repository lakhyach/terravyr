import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Regression guard for the MapLibre security remediation (Phase 7 §5).
// GHSA-jrc7-96c5-q579 (CVE-2026-85061): zero-click XSS in maplibre-gl <= 6.4.0
// via the attribution control rendering unsanitized style-source attribution with
// innerHTML. The map page is only safe while ALL of the following hold, so each is
// asserted here:
//   1. maplibre-gl resolves to a patched release (>= 6.4.1),
//   2. the component keeps `attributionControl: false` (removes the attack surface),
//   3. the v6 ESM worker is self-hosted via setWorkerUrl (required under a bundler
//      and by the enforced CSP, which blocks blob workers).
//   4. the self-hosted worker asset exists and matches the installed library version
//      (guards against drift when maplibre-gl is bumped without re-copying the asset).

const ROOT = process.cwd();
const component = readFileSync(path.join(ROOT, "components/saas/TraceabilityMap.tsx"), "utf8");
const manifest = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
const installed = JSON.parse(
  readFileSync(path.join(ROOT, "node_modules/maplibre-gl/package.json"), "utf8")
);

function semverAtLeast(v: string, min: [number, number, number]): boolean {
  const [maj, mi, pa] = v.split("-")[0].split(".").map(Number);
  return maj > min[0] || (maj === min[0] && (mi > min[1] || (mi === min[1] && pa >= min[2])));
}

describe("MapLibre security configuration (GHSA-jrc7-96c5-q579)", () => {
  it("declares a maplibre-gl dependency and resolves to a patched version (>= 6.4.1)", () => {
    expect(manifest.dependencies["maplibre-gl"]).toBeTruthy();
    expect(semverAtLeast(installed.version, [6, 4, 1])).toBe(true);
  });

  it("keeps the attribution control disabled in the map component", () => {
    expect(component).toMatch(/attributionControl:\s*false/);
  });

  it("self-hosts the v6 module worker via setWorkerUrl (CSP-compatible, bundler-required)", () => {
    expect(component).toMatch(/setWorkerUrl\(\s*["']\/maplibre-gl-worker\.mjs["']\s*\)/);
  });

  it("ships the worker asset in public/ and it matches the installed library version", () => {
    const workerPath = path.join(ROOT, "public/maplibre-gl-worker.mjs");
    const worker = readFileSync(workerPath, "utf8");
    expect(worker.length).toBeGreaterThan(100_000);
    expect(worker).toContain(installed.version);
    // The bundled worker must be self-contained: no relative/absolute import
    // specifiers that would 404 when served straight out of public/.
    expect(worker).not.toMatch(/from\s+["'][./]/);
  });
});
