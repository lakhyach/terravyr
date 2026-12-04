"use client";

/**
 * Shared digital-twin rendering foundation.
 *
 * Every Terravyr 3D scene (the industrial ecosystem twin used by the dashboard
 * and risk views, the cargo-port twin, and any future environmental / replay /
 * mission-control surface) renders into its OWN WebGL context — they mount on
 * different routes and are never on screen simultaneously, so a single shared
 * <Canvas> would not help and would couple unrelated pages. Asset data (GLTF,
 * textures, HDRI) is already shared process-wide through drei's global caches
 * (`useGLTF.preload`, `useEnvironment`).
 *
 * What genuinely belongs in one place — and is consolidated here — is the
 * renderer/environment/camera *configuration* and the GPU-resource lifecycle:
 *   • one HDRI environment path (single download, drei-cached across scenes)
 *   • one WebGL renderer profile (antialias / colour / tone-mapping / dpr)
 *   • one set of atmospheric Sky coefficients and OrbitControls defaults
 *   • one cinematic camera frustum-fit calculation (was duplicated verbatim in
 *     IndustrialEcosystemScene.CameraInit and CargoPortScene.AutoFit)
 *   • one disposal helper so scene-local ShaderMaterials / BufferGeometries are
 *     released when a scene unmounts (R3F only auto-disposes objects it created
 *     declaratively, not `new`-ed resources passed via props or <primitive/>).
 *
 * Future twin features (satellite layers, climate overlays, weather, replay)
 * reuse these primitives instead of re-deriving renderer config or leaking GPU
 * memory.
 */

import { useEffect } from "react";
import * as THREE from "three";

/** Single shared HDRI environment. drei's `useEnvironment` caches it by URL, so
 *  every scene that references this constant shares one decoded texture. */
export const TWIN_HDRI = "/hdri/niederwihl_forest_2k.hdr";

/** Shared device-pixel-ratio clamp for every twin Canvas. */
export const TWIN_DPR: [number, number] = [1, 2];

/** Shared atmospheric Sky coefficients (turbidity / rayleigh vary per scene). */
export const TWIN_SKY = { mieCoefficient: 0.005, mieDirectionalG: 0.85 } as const;

/** Shared OrbitControls defaults (autoRotateSpeed / maxPolarAngle vary per scene). */
export const TWIN_CONTROLS = {
  makeDefault: true,
  enablePan: true,
  enableZoom: true,
  enableDamping: true,
  dampingFactor: 0.06,
} as const;

/**
 * Shared WebGL renderer profile. `toneMappingExposure` is the only knob scenes
 * tune (harbour daylight vs forested industrial site), so it is a parameter.
 */
export function twinGL(toneMappingExposure: number) {
  return {
    antialias: true,
    alpha: false,
    powerPreference: "high-performance" as const,
    toneMappingExposure,
  };
}

/**
 * Cinematic frustum fit.
 *
 * Returns the camera distance at which an object of bounding `radius` fills
 * `fill` fraction of the *smaller* viewport axis, for a perspective camera of
 * `fovDeg` (vertical FOV in degrees) at the given viewport `aspect`. This is the
 * exact calculation previously inlined in both twin scenes:
 *
 *   vHalf      = degToRad(fovDeg) / 2
 *   halfAngle  = min(vHalf, atan(tan(vHalf) * aspect))   // limiting axis
 *   distance   = radius / sin(fill * halfAngle)
 */
export function fitDistance(radius: number, fovDeg: number, aspect: number, fill: number): number {
  const vHalf = THREE.MathUtils.degToRad(fovDeg) / 2;
  const halfAngle = Math.min(vHalf, Math.atan(Math.tan(vHalf) * aspect));
  return radius / Math.sin(fill * halfAngle);
}

/**
 * Dispose a scene-local GPU resource (ShaderMaterial, BufferGeometry, Texture,
 * …) when the owning component unmounts or the resource is replaced. Use ONLY
 * for resources created with `new` inside a component — never for cloned GLTF
 * geometry/materials, which share references with drei's cache and must not be
 * disposed.
 */
export function useDispose(resource: { dispose: () => void } | null | undefined) {
  useEffect(() => {
    return () => {
      resource?.dispose?.();
    };
  }, [resource]);
}
