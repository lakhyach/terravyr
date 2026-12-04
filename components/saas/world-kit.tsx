"use client";

/**
 * Shared "living world" kit used by BOTH the dashboard ecosystem and the risk
 * threat environment, so the two scenes look like one cohesive operational intelligence view:
 *   • CrystalField   — premium black-space crystalline dust (subtle, reflective)
 *   • RiverWater     — animated flowing-water shader (fresnel, ripples, foam)
 *   • Rocks          — photoscanned rocks, bbox-snapped to terrain, clamped
 *   • makeHeightAt   — terrain raycaster (null when off-terrain / off-land)
 *   • placeOnLand    — rejection-sampling placement that excludes the river
 */

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { SkeletonUtils } from "three-stdlib";
import * as THREE from "three";

// River path constants — MUST match scripts/blender/gen_world_assets.py.
export const RIVER_AMP = 6.0;
export const RIVER_FREQ = 0.16;
export const RIVER_HALF = 2.4;
export const riverY = (x: number) => Math.sin(x * RIVER_FREQ) * RIVER_AMP;

export type HeightFn = (x: number, z: number) => number | null;

export function hashStr(s: string) { let t = 17; for (const c of s) t = (t * 33 + c.charCodeAt(0)) % 9973; return t / 9973; }
export function clone(s: THREE.Group) { return s.clone(true); }
/** Skeleton-aware clone — REQUIRED for rigged/animated GLBs so each instance has
 *  its own independent skeleton (a plain .clone() shares bones and breaks anim). */
export function skeletonClone(s: THREE.Object3D) { return SkeletonUtils.clone(s) as THREE.Group; }

/** Build a downward raycaster against the terrain mesh. Returns null off-terrain. */
export function makeHeightAt(terrainScene: THREE.Group): HeightFn {
  let mesh: THREE.Mesh | null = null;
  terrainScene.traverse((o) => { if ((o as THREE.Mesh).isMesh && !mesh) mesh = o as THREE.Mesh; });
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  return (x: number, z: number) => {
    if (!mesh) return 0;
    ray.set(new THREE.Vector3(x, 60, z), down);
    const hit = ray.intersectObject(mesh, true)[0];
    return hit ? hit.point.y : null;
  };
}

/**
 * Terrain-aware placement: rejection-samples positions on dry land, excluding
 * the river spline, off-terrain rim, and underwater dips. Deterministic by seed.
 */
export function placeOnLand(
  heightAt: HeightFn, seed: string, ringMin: number, ringMax: number,
  { minY = 0.3, riverPad = RIVER_HALF * 2.2, maxRadius = 18 }: { minY?: number; riverPad?: number; maxRadius?: number } = {},
): { x: number; y: number; z: number } | null {
  for (let i = 0; i < 28; i++) {
    const a = hashStr(`${seed}:a${i}`) * Math.PI * 2;
    const r = Math.min(ringMin + hashStr(`${seed}:r${i}`) * (ringMax - ringMin), maxRadius);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(z - riverY(x)) < riverPad) continue;     // exclude river channel
    const y = heightAt(x, z);
    if (y == null || y < minY) continue;                  // off-terrain / underwater
    return { x, y, z };
  }
  return null;
}

/** Place a fixed count of entities on land, evenly distributed across a ring. */
export function placeMany(
  heightAt: HeightFn, count: number, seedPrefix: string, ringMin: number, ringMax: number,
  opts?: Parameters<typeof placeOnLand>[4],
) {
  const out: { x: number; y: number; z: number; i: number }[] = [];
  for (let i = 0; i < count; i++) {
    const p = placeOnLand(heightAt, `${seedPrefix}:${i}`, ringMin, ringMax, opts);
    if (p) out.push({ ...p, i });
  }
  return out;
}

/**
 * Premium black-space crystalline dust. Low-density instanced octahedrons in a
 * shell that sits CLOSE enough to read against the void (and inside the fog
 * near-plane), self-illuminated so they show before/without the HDRI. Slowly
 * drift + rotate with gentle group parallax. Reflective silver/cyan — luxury.
 */
export function CrystalField({ count = 150, tint = "#dbeeff" }: { count?: number; tint?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const data = useMemo(() => Array.from({ length: count }, (_, i) => {
    const a = hashStr(`ca${i}`) * Math.PI * 2;
    const rad = 15 + hashStr(`cr${i}`) * 26;            // 15..41 — within view + fog near
    return {
      x: Math.cos(a) * rad,
      y: 2 + hashStr(`cy${i}`) * 26,                    // spread through the frame
      z: Math.sin(a) * rad,
      s: 0.08 + hashStr(`cs${i}`) ** 2 * 0.34,          // tiny → small
      spin: hashStr(`cp${i}`) * Math.PI * 2,
      drift: 0.1 + hashStr(`cd${i}`) * 0.35,
      amp: 0.5 + hashStr(`cam${i}`) * 1.6,
    };
  }), [count]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const m = ref.current;
    if (!m) return;
    for (let i = 0; i < data.length; i++) {
      const p = data[i];
      dummy.position.set(p.x, p.y + Math.sin(t * p.drift + p.spin) * p.amp, p.z);
      dummy.rotation.set(t * 0.1 + p.spin, t * 0.14 + p.spin, t * 0.06);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    m.rotation.y = t * 0.01; // slow parallax drift of the whole field
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={tint} metalness={0.7} roughness={0.15} emissive="#9fd0f0" emissiveIntensity={0.9} envMapIntensity={1.5} transparent opacity={0.95} />
    </instancedMesh>
  );
}

const WATER_VERT = /* glsl */`
  varying vec3 vWorld; varying vec2 vUv; varying vec3 vNormalW;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 p = position;
    float w = sin(p.x * 0.7 + uTime * 1.3) * 0.04 + cos(p.z * 0.9 - uTime * 1.0) * 0.03;
    p.y += w;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorld = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const WATER_FRAG = /* glsl */`
  precision highp float;
  varying vec3 vWorld; varying vec2 vUv; varying vec3 vNormalW;
  uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam; uniform vec3 uSky; uniform vec3 uSun;
  void main() {
    float n1 = sin(vWorld.x * 1.3 + uTime * 1.5);
    float n2 = sin(vWorld.z * 1.7 - uTime * 1.15);
    float n3 = sin((vWorld.x + vWorld.z) * 0.9 + uTime * 0.8);
    vec3 n = normalize(vNormalW + vec3(n1 + n3, 0.0, n2 - n3) * 0.09);
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.0);
    float edge = smoothstep(0.0, 0.16, vUv.y) * smoothstep(0.0, 0.16, 1.0 - vUv.y);
    vec3 base = mix(uShallow, uDeep, edge);
    vec3 col = mix(base, uSky, fres * 0.55);
    vec3 h = normalize(viewDir + uSun);
    col += pow(max(dot(n, h), 0.0), 80.0) * vec3(1.0);
    float foam = smoothstep(0.82, 1.0, sin(vUv.y * 26.0 + uTime * 2.2) * 0.5 + 0.5) * (1.0 - edge);
    col = mix(col, uFoam, foam * 0.45);
    gl_FragColor = vec4(col, 0.93);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Animated flowing-water shader applied to the river ribbon geometry. */
export function RiverWater({ scene, sky = "#3a5f78" }: { scene: THREE.Group; sky?: string }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color("#0a2d3a") },
      uShallow: { value: new THREE.Color("#1f6f7e") },
      uFoam: { value: new THREE.Color("#dff3f5") },
      uSky: { value: new THREE.Color(sky) },
      uSun: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
    },
  }), [sky]);
  const obj = useMemo(() => {
    const c = clone(scene);
    c.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = material; });
    return c;
  }, [scene, material]);
  useFrame((state) => { material.uniforms.uTime.value = state.clock.elapsedTime; });
  // keep a ref so the material is retained
  matRef.current = material;
  return <primitive object={obj} />;
}

/**
 * Photoscanned rock scatter. Each instance's bounding-box bottom is snapped to
 * the terrain (no floating), positions are clamped to dry land within maxRadius
 * (no cliffs hanging off the terrain edge), and over-water spots are skipped.
 */
export function Rocks({ scene, count, ringMin, ringMax, targetSize, seed, heightAt, maxRadius = 16 }: {
  scene: THREE.Group; count: number; ringMin: number; ringMax: number; targetSize: number; seed: string; heightAt: HeightFn; maxRadius?: number;
}) {
  const factor = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3(); box.getSize(size);
    return targetSize / (Math.max(size.x, size.y, size.z) || 1);
  }, [scene, targetSize]);
  const items = useMemo(() => {
    const out: THREE.Group[] = [];
    for (let i = 0; i < count; i++) {
      const p = placeOnLand(heightAt, `${seed}:${i}`, ringMin, ringMax, { minY: -0.2, riverPad: RIVER_HALF * 1.3, maxRadius });
      if (!p) continue;
      const s = factor * (0.55 + hashStr(`${seed}sz${i}`) * 0.9);
      const c = clone(scene);
      c.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      c.scale.setScalar(s);
      c.rotation.y = hashStr(`${seed}rot${i}`) * Math.PI * 2;
      c.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(c);
      c.position.set(p.x, p.y - box.min.y - 0.05, p.z);
      out.push(c);
    }
    return out;
  }, [scene, count, ringMin, ringMax, factor, seed, heightAt, maxRadius]);
  return <>{items.map((o, i) => <primitive key={i} object={o} />)}</>;
}

/** A blinking rooftop beacon light (small — sits atop an antenna, not a floating orb). */
export function BeaconLight({ position, color }: { position: [number, number, number]; color: string }) {
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const b = (Math.sin(state.clock.elapsedTime * 2.6 + position[0]) + 1) * 0.5;
    ref.current.emissiveIntensity = 1.2 + b * 4.5;
  });
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.05, 8, 8]} />
      <meshStandardMaterial ref={ref} color={color} emissive={color} emissiveIntensity={3} toneMapped={false} />
    </mesh>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
   Shared premium asset library (Kenney industrial/factory/roads + Poly Haven
   electricity poles + Fab cargo container). Loaded ONCE via useKit() and shared
   by both scenes so the dashboard and risk worlds are built from identical,
   production-quality models.
   ────────────────────────────────────────────────────────────────────────── */
export const KIT_PATHS = [
  "/models/kit/industrial/building-1.glb", "/models/kit/industrial/building-2.glb", "/models/kit/industrial/building-3.glb",
  "/models/kit/industrial/building-4.glb", "/models/kit/industrial/building-5.glb", "/models/kit/industrial/building-6.glb",
  "/models/kit/industrial/chimney.glb", "/models/kit/industrial/tank.glb",
  "/models/kit/factory/crane.glb", "/models/kit/factory/structure-tall.glb",
  "/models/kit/roads/road-bridge.glb", "/models/kit/roads/bridge-pillar.glb", "/models/kit/roads/streetlight.glb",
  "/models/electricity_poles/modular_electricity_poles_2k.gltf",
  "/models/cargo_container/scene.gltf",
  "/models/antenna.glb",
] as const;
KIT_PATHS.forEach((p) => useGLTF.preload(p));

export type Kit = {
  buildings: THREE.Group[]; chimney: THREE.Group; tank: THREE.Group; crane: THREE.Group; structureTall: THREE.Group;
  roadBridge: THREE.Group; bridgePillar: THREE.Group; streetlight: THREE.Group;
  poles: THREE.Group; container: THREE.Group; antenna: THREE.Group;
};

/** Load the entire shared kit in one call (array form keeps hook order stable). */
export function useKit(): Kit {
  const g = useGLTF(KIT_PATHS as unknown as string[]);
  return {
    buildings: [g[0].scene, g[1].scene, g[2].scene, g[3].scene, g[4].scene, g[5].scene],
    chimney: g[6].scene, tank: g[7].scene, crane: g[8].scene, structureTall: g[9].scene,
    roadBridge: g[10].scene, bridgePillar: g[11].scene, streetlight: g[12].scene,
    poles: g[13].scene, container: g[14].scene, antenna: g[15].scene,
  };
}

/** Deterministic pick from an array by string seed. */
export function pick<T>(arr: T[], seed: string): T { return arr[Math.floor(hashStr(seed) * arr.length) % arr.length]; }

/**
 * Places a heterogeneous GLB model at (x,z) on terrain height y, NORMALISED to a
 * target world size by bounding box (so Kenney/Poly Haven/Fab assets at wildly
 * different source scales all sit correctly) and snapped so its base touches the
 * ground (no floating, regardless of the model's pivot). Returns the fitted top
 * Y via onFit so callers can place rooftop beacons.
 */
export function PlacedModel({
  scene, x, y, z, targetHeight, targetDim, rotationY = 0, sink = 0, onOver, onOut,
}: {
  scene: THREE.Group; x: number; y: number; z: number;
  targetHeight?: number; targetDim?: number; rotationY?: number; sink?: number;
  onOver?: (e: ThreeEvent<PointerEvent>) => void; onOut?: (e: ThreeEvent<PointerEvent>) => void;
}) {
  const obj = useMemo(() => {
    const c = clone(scene);
    c.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    const pre = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3(); pre.getSize(size);
    let s = 1;
    if (targetHeight) s = targetHeight / (size.y || 1);
    else if (targetDim) s = targetDim / (Math.max(size.x, size.z) || 1);
    c.scale.setScalar(s);
    c.rotation.y = rotationY;
    c.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c);
    c.position.set(x, y - box.min.y - sink, z);
    return c;
  }, [scene, x, y, z, targetHeight, targetDim, rotationY, sink]);
  return <primitive object={obj} onPointerOver={onOver} onPointerOut={onOut} />;
}
