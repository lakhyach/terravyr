import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { fitDistance, twinGL, TWIN_DPR, TWIN_HDRI } from "@/components/saas/three/twin-render";

/**
 * Reference implementation = the exact math that was inlined in
 * IndustrialEcosystemScene.CameraInit and CargoPortScene.AutoFit before the
 * shared `fitDistance` extraction. These tests lock in numeric identity so the
 * consolidation is provably behavior-preserving.
 */
function referenceFit(radius: number, fovDeg: number, aspect: number, fill: number): number {
  const vHalf = THREE.MathUtils.degToRad(fovDeg) / 2;
  const hHalf = Math.atan(Math.tan(vHalf) * aspect);
  const halfAngle = Math.min(vHalf, hHalf);
  return radius / Math.sin(fill * halfAngle);
}

describe("fitDistance (shared camera frustum fit)", () => {
  const cases: Array<[string, number, number, number, number]> = [
    // [label, radius, fovDeg, aspect, fill]
    ["industrial dashboard", 50, 42, 16 / 9, 0.9],
    ["industrial risk", 50, 42, 16 / 9, 1.18],
    ["industrial portrait", 80, 42, 0.6, 0.9],
    ["cargo dashboard", 300, 34, 16 / 9, 0.82],
    ["cargo risk", 300, 30, 16 / 9, 0.9],
    ["square viewport", 120, 50, 1, 0.85],
    ["ultrawide", 200, 42, 21 / 9, 0.9],
  ];

  for (const [label, radius, fov, aspect, fill] of cases) {
    it(`matches the original inline formula: ${label}`, () => {
      expect(fitDistance(radius, fov, aspect, fill)).toBeCloseTo(referenceFit(radius, fov, aspect, fill), 10);
    });
  }

  it("is monotonic in radius (bigger object → farther camera)", () => {
    const a = fitDistance(40, 42, 1.6, 0.9);
    const b = fitDistance(80, 42, 1.6, 0.9);
    expect(b).toBeGreaterThan(a);
  });

  it("a tighter fill fraction pushes the camera closer", () => {
    const wide = fitDistance(50, 42, 1.6, 0.9);
    const tight = fitDistance(50, 42, 1.6, 1.18);
    expect(tight).toBeLessThan(wide);
  });
});

describe("twin renderer profile constants", () => {
  it("twinGL carries the shared profile and the per-scene exposure", () => {
    const gl = twinGL(0.84);
    expect(gl.antialias).toBe(true);
    expect(gl.alpha).toBe(false);
    expect(gl.powerPreference).toBe("high-performance");
    expect(gl.toneMappingExposure).toBe(0.84);
  });

  it("exposes a single shared dpr clamp and HDRI path", () => {
    expect(TWIN_DPR).toEqual([1, 2]);
    expect(TWIN_HDRI).toBe("/hdri/niederwihl_forest_2k.hdr");
  });
});
