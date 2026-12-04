"use client";

/**
 * IndustrialModelScene — renders the Terravyr Master Operational Intelligence View shown
 * IDENTICALLY on the dashboard and risk pages.
 *
 * The model (`/terravyr_twin.glb`) is procedurally generated in Blender
 * (see scripts/blender/build_twin.py): a zoned industrial ecosystem —
 * manufacturing + cooling towers/chimneys, warehouses, container yard with
 * gantry cranes, rail terminal, road network, utilities (solar/wind/tanks),
 * water treatment, admin HQ, wrapped in forested hills and a river. It is
 * Draco-compressed (~0.6 MB) and carries 21 looping animation clips (wind
 * rotors, crane trolleys, a cargo train, delivery trucks) that are all played
 * on mount so the world feels alive.
 *
 * Orientation: exported +Y-up, so it is already upright in three.js (no
 * rotation hack). Framing: a deterministic frustum-fit (AutoFit) measures the
 * model and places the camera as a cinematic aerial 3/4 view so the very first
 * frame is already the ideal composition — centred, close, filling the canvas,
 * no clipping, no manual zoom. OrbitControls stay active afterwards. Both pages
 * render the exact same scene.
 */

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF, useAnimations, Environment, Sky, ContactShadows } from "@react-three/drei";
import { EffectComposer, Bloom, SMAA, SSAO, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { TWIN_HDRI, TWIN_DPR, TWIN_SKY, TWIN_CONTROLS, twinGL, fitDistance } from "@/components/saas/three/twin-render";

const DEFAULT_MODEL = "/terravyr_twin.glb";
const DRACO = "/draco/"; // local Draco decoder (offline, no CDN dependency)
useGLTF.preload(DEFAULT_MODEL, DRACO);

type IndustrialModelSceneProps = {
  modelPath?: string;
  manifestPath?: string;
};

// Cinematic aerial 3/4 framing constants (shared by both pages, computed from
// the model bounds — no arbitrary camera coordinates).
const FILL = 0.95; // fraction of the limiting viewport axis the ecosystem spans
const AZIMUTH = 1.16; // ~66° → front 3/4: campus width spans the frame, districts recede (matches reference)
const ELEVATION = 0.55; // ~31° above horizon → architectural aerial, not top-down

function IndustrialModel({
  groupRef,
  modelPath,
}: {
  groupRef: React.MutableRefObject<THREE.Group | null>;
  modelPath: string;
}) {
  const { scene, animations } = useGLTF(modelPath, DRACO);
  const { actions, mixer } = useAnimations(animations, groupRef);
  useMemo(() => {
    scene.updateMatrixWorld(true);
    // Recentre on X/Z and drop onto y=0 so orbit + framing stay predictable.
    const box = new THREE.Box3().setFromObject(scene);
    const center = box.getCenter(new THREE.Vector3());
    scene.position.x -= center.x;
    scene.position.z -= center.z;
    scene.position.y -= box.min.y;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.frustumCulled = true;
        m.castShadow = false;
        m.receiveShadow = false;
      }
    });
  }, [scene]);
  // Play every baked clip on a loop so vehicles / turbines / cranes stay alive.
  useEffect(() => {
    mixer.timeScale = 1.4; // slightly livelier than real-time at aerial altitude
    const started = Object.values(actions).filter(Boolean) as THREE.AnimationAction[];
    started.forEach((a) => a.reset().setLoop(THREE.LoopRepeat, Infinity).play());
    return () => started.forEach((a) => a.stop());
  }, [actions, mixer]);
  return <primitive ref={groupRef} object={scene} />;
}

/**
 * Measures the model and frames the camera as an aerial 3/4 view that fills the
 * viewport, centred and un-clipped, on the first frame. Re-runs when the loaded
 * model or the viewport size changes.
 */
function AutoFit({
  groupRef,
  modelPath,
}: {
  groupRef: React.MutableRefObject<THREE.Group | null>;
  modelPath: string;
}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const size = useThree((s) => s.size);
  const { scene: gltf } = useGLTF(modelPath, DRACO);
  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    grp.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(grp);
    if (box.isEmpty()) return;
    const sz = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    // Frame the built core: the terrain/forest extend well past the industrial
    // content, so fit to ~two-thirds of the full footprint and let the outer
    // terrain + treeline bleed off the edges (natural, and fills the canvas).
    const footprint = Math.hypot(sz.x, sz.z) * 0.5 * 0.6;

    const aspect = size.width / Math.max(size.height, 1);
    const dist = fitDistance(footprint, camera.fov, aspect, FILL);

    const dir = new THREE.Vector3(
      Math.cos(ELEVATION) * Math.cos(AZIMUTH),
      Math.sin(ELEVATION),
      Math.cos(ELEVATION) * Math.sin(AZIMUTH),
    );
    const target = center.clone();
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.near = Math.max(0.1, dist - footprint * 4);
    camera.far = dist + Math.max(footprint * 12, 4000);
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    if (controls) {
      controls.target.copy(target);
      controls.minDistance = dist * 0.25;
      controls.maxDistance = dist * 3;
      controls.update();
    }
  }, [groupRef, gltf, camera, controls, size.width, size.height]);
  return null;
}

export function IndustrialModelScene({
  modelPath = DEFAULT_MODEL,
  manifestPath,
}: IndustrialModelSceneProps = {}) {
  const groupRef = useRef<THREE.Group | null>(null);
  const sun = useMemo(() => new THREE.Vector3(180, 240, 140), []);

  useEffect(() => {
    if (!manifestPath) return;
    void fetch(manifestPath).catch(() => undefined);
  }, [manifestPath]);

  return (
    <Canvas
      dpr={TWIN_DPR}
      shadows={false}
      // Initial camera is a placeholder for one frame; AutoFit computes the real
      // position/target/near/far from the model bounds as soon as it mounts.
      camera={{ position: [200, 150, 220], fov: 42, near: 1, far: 12000 }}
      // Lower exposure + ACES (R3F default) → filmic, not washed-out.
      gl={twinGL(0.9)}
    >
      <Sky distance={12000} sunPosition={[sun.x, sun.y, sun.z]} turbidity={10} rayleigh={0.7} mieCoefficient={TWIN_SKY.mieCoefficient} mieDirectionalG={TWIN_SKY.mieDirectionalG} />
      <fog attach="fog" args={["#aeb9c6", 1200, 6500]} />
      <hemisphereLight args={["#dce8ff", "#2a3038", 0.55]} />
      <ambientLight intensity={0.14} />
      {/* warm key sun + cool sky fill for contrast/depth (no flat white) */}
      <directionalLight position={[sun.x, sun.y, sun.z]} intensity={2.5} color="#ffe7c2" />
      <directionalLight position={[-140, 100, -170]} intensity={0.4} color="#aec6ff" />
      <Suspense fallback={null}>
        <Environment files={TWIN_HDRI} environmentIntensity={0.72} />
        <IndustrialModel groupRef={groupRef} modelPath={modelPath} />
        {/* baked ground contact shadow grounds the whole campus (single pass) */}
        <ContactShadows position={[0, 0.05, 0]} scale={520} resolution={2048}
          blur={2.6} opacity={0.62} far={150} frames={1} color="#141a20" />
        <AutoFit groupRef={groupRef} modelPath={modelPath} />
      </Suspense>
      <OrbitControls {...TWIN_CONTROLS} maxPolarAngle={Math.PI / 2.05} />
      {/* Post: screen-space ambient occlusion for crevice/base depth, subtle
          bloom on the emissive warning beacons, and SMAA edge cleanup. ACES tone
          mapping is left to the renderer default (no double grading). */}
      <EffectComposer multisampling={0} enableNormalPass>
        <SSAO
          blendFunction={BlendFunction.MULTIPLY}
          samples={20}
          radius={0.12}
          intensity={9}
          luminanceInfluence={0.7}
          bias={0.025}
          fade={0.02}
        />
        <Bloom mipmapBlur luminanceThreshold={1.25} intensity={0.4} />
        <Vignette eskil={false} offset={0.3} darkness={0.5} />
        <SMAA />
      </EffectComposer>
    </Canvas>
  );
}
