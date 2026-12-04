"use client";

/**
 * CargoPortScene — the primary living digital-twin world (imported "isometric
 * cargo port", web-optimised GLB) composed into a premium real-time scene:
 *   • DETERMINISTIC auto-fit camera that measures the model's bounding box after
 *     load and computes the distance from FOV + canvas aspect so the port fills
 *     the viewport on the first frame (≈82% dashboard, ≈92% risk).
 *   • a large animated ocean shader (deep blue/teal, ripples, Fresnel sky
 *     reflection — never black) extending to the horizon.
 *   • atmospheric sky + professional HDRI / sun / ambient lighting.
 *   • subtle life: ocean swell, gentle camera drift, birds.
 *
 * NOTE ON ANIMATION: the imported asset is a merged static mesh (≈2777 unnamed
 * primitives, no rig), so its own trucks/cranes/ship cannot be individually
 * animated. World-level motion is added here; rigged workers/vehicles need
 * separate assets (see research notes).
 */

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF, Environment, Sky, useAnimations } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { TWIN_HDRI, TWIN_DPR, TWIN_SKY, TWIN_CONTROLS, twinGL, fitDistance, useDispose } from "@/components/saas/three/twin-render";

const MODEL = "/models/cargo_port/cargo_port_web.glb";
useGLTF.preload(MODEL);
const MARINE = {
  tug: "/models/marine/tugboat.glb",
  ship: "/models/marine/cargoship.glb",
  buoy: "/models/marine/buoy.glb",
  coast: "/models/marine/coast.glb",
};
Object.values(MARINE).forEach((m) => useGLTF.preload(m));

type Variant = "dashboard" | "risk";

function Port({ groupRef }: { groupRef: React.MutableRefObject<THREE.Group | null> }) {
  const { scene } = useGLTF(MODEL);
  useMemo(() => {
    // 1) Hide the model's own 389×389 flat water/ground plane (the "black water").
    // 2) Fix the imported metalness: most surfaces ship as metalness=1 (a common
    //    export error). A full metal has no diffuse albedo and only shows env
    //    reflections — so the dark-grey ASPHALT crushes to near-black under the
    //    HDRI. Asphalt/concrete/painted containers are dielectrics → metalness 0,
    //    which lets their albedo light correctly (charcoal-grey roads, etc.).
    const box = new THREE.Box3(); const sz = new THREE.Vector3();
    const fixed = new Set<string>();
    const lifted = new Set<string>();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      box.setFromObject(m); box.getSize(sz);
      if (Math.max(sz.x, sz.z) > 250 && sz.y < 20) { m.visible = false; return; }
      // The dock/road surface (mesh "ground", textured with the dark charcoal
      // zone.jpg ≈ RGB 58) is the asphalt. Lift its albedo via a >1 colour
      // multiplier so it reads as realistic grey instead of crushing to black.
      const isAsphalt = /ground|road|asphalt|tarmac|zone/i.test(m.name);
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mm of mats) {
        const sm = mm as THREE.MeshStandardMaterial;
        if (!sm) continue;
        if (!fixed.has(sm.uuid)) {
          fixed.add(sm.uuid);
          sm.metalness = 0;          // dielectric — show albedo, not just reflections
          sm.envMapIntensity = 0.85; // subtle, realistic environment sheen
          sm.needsUpdate = true;
        }
        if (isAsphalt && sm.color && !lifted.has(sm.uuid)) {
          lifted.add(sm.uuid);
          sm.color.setScalar(2.0); // lift dark asphalt texture to readable grey
          sm.needsUpdate = true;
        }
      }
    });
  }, [scene]);
  return <primitive ref={groupRef} object={scene} />;
}

/**
 * Auto-fit: runs AFTER the model has loaded (it lives inside <Suspense>) and
 * after OrbitControls exists. Measures the model's world bounding box, derives
 * the camera distance from the (FOV, aspect) frustum so the footprint fills the
 * requested fraction of the viewport, then positions the camera on a cinematic
 * isometric vector and points the controls at the model centre.
 */
function AutoFit({ variant, groupRef, onWaterLevel }: { variant: Variant; groupRef: React.MutableRefObject<THREE.Group | null>; onWaterLevel: (y: number) => void }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const size = useThree((s) => s.size);
  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    grp.updateWorldMatrix(true, true);
    // Bounding box of VISIBLE meshes only (the hidden 389 water plane is excluded,
    // so this is the true port + dock extent — Box3.setFromObject would include
    // hidden geometry, so we union per-mesh boxes and skip invisible ones).
    const fit = new THREE.Box3();
    const mb = new THREE.Box3();
    grp.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.visible === false || !m.geometry) return;
      mb.setFromObject(m);
      if (mb.isEmpty()) return;
      fit.union(mb);
    });
    if (fit.isEmpty()) return;
    const sz = fit.getSize(new THREE.Vector3());
    const center = fit.getCenter(new THREE.Vector3());
    const footprint = Math.hypot(sz.x, sz.z) * 0.5;

    const aspect = size.width / Math.max(size.height, 1);
    const fill = variant === "risk" ? 0.9 : 0.82;
    const dist = fitDistance(footprint, camera.fov, aspect, fill);
    const az = Math.PI / 4, el = 0.5;
    const dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    const target = new THREE.Vector3(center.x, center.y, center.z);
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.near = Math.max(0.5, dist - footprint * 3);
    camera.far = dist + 14000;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    if (controls) { controls.target.copy(target); controls.minDistance = dist * 0.4; controls.maxDistance = dist * 3.5; controls.update(); }
    // place the ocean near the dock waterline (≈45% up the visible structure)
    onWaterLevel(fit.min.y + sz.y * 0.45);
  }, [variant, groupRef, camera, controls, size.width, size.height, onWaterLevel]);
  return null;
}

/* ── Animated harbour ocean — deep blue/teal, ripples, sky reflection (never black) ── */
const OCEAN_VERT = /* glsl */`
  varying vec3 vWorld; varying vec3 vNormalW;
  uniform float uTime;
  void main() {
    vec3 p = position;
    float w = sin(p.x * 0.012 + uTime * 0.6) * 1.4 + cos(p.y * 0.015 - uTime * 0.5) * 1.1;
    vec3 displaced = p + vec3(0.0, 0.0, w);
    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vWorld = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const OCEAN_FRAG = /* glsl */`
  precision highp float;
  varying vec3 vWorld; varying vec3 vNormalW;
  uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uSun;
  void main() {
    // ripple normal from layered waves
    float n1 = sin(vWorld.x * 0.06 + uTime * 1.0);
    float n2 = sin(vWorld.z * 0.08 - uTime * 0.85);
    float n3 = sin((vWorld.x + vWorld.z) * 0.035 + uTime * 0.5);
    vec3 n = normalize(vNormalW + vec3(n1 + n3, 0.0, n2 - n3) * 0.12);
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 4.0);
    // base water: shimmer between shallow + deep
    float wave = 0.5 + 0.5 * sin(vWorld.x * 0.02 + vWorld.z * 0.018 + uTime * 0.4);
    vec3 water = mix(uDeep, uShallow, wave * 0.55 + 0.15);
    // always-present sky reflection floor (0.32) + extra at grazing angles (Fresnel)
    float refl = clamp(0.32 + fres * 0.6, 0.0, 1.0);
    vec3 col = mix(water, uSky, refl * 0.5);
    // sun glint
    vec3 h = normalize(viewDir + uSun);
    col += pow(max(dot(n, h), 0.0), 90.0) * vec3(1.0) * 0.8;
    // never let it crush to black
    col = max(col, uDeep * 0.85);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function Ocean({ deep, shallow, sky, sun, y }: { deep: string; shallow: string; sky: string; sun: THREE.Vector3; y: number }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: OCEAN_VERT, fragmentShader: OCEAN_FRAG,
    uniforms: {
      uTime: { value: 0 }, uDeep: { value: new THREE.Color(deep) }, uShallow: { value: new THREE.Color(shallow) },
      uSky: { value: new THREE.Color(sky) }, uSun: { value: sun.clone().normalize() },
    },
  }), [deep, shallow, sky, sun]);
  useFrame((s) => { mat.uniforms.uTime.value = s.clock.elapsedTime; });
  useDispose(mat);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} material={mat}>
      <planeGeometry args={[8000, 8000, 220, 220]} />
    </mesh>
  );
}

/* ── Subtle birds drifting overhead ── */
function Birds({ count, center }: { count: number; center: THREE.Vector3 }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({
    r: 130 + (i % 3) * 45, h: 150 + (i * 7) % 50, sp: 0.06 + (i % 5) * 0.01, ph: i * 0.9, wob: (i % 4) * 0.3,
  })), [count]);
  useFrame((s) => {
    const t = s.clock.elapsedTime; const m = ref.current; if (!m) return;
    seeds.forEach((b, i) => {
      const a = t * b.sp + b.ph;
      dummy.position.set(center.x + Math.cos(a) * b.r, b.h + Math.sin(t * 0.5 + b.ph) * 5, center.z + Math.sin(a) * b.r);
      dummy.rotation.set(0, -a + Math.PI / 2, Math.sin(t * 6 + b.wob) * 0.5);
      dummy.scale.setScalar(2.6);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <coneGeometry args={[1.6, 0.22, 3]} />
      <meshStandardMaterial color="#1b1f24" roughness={0.9} />
    </instancedMesh>
  );
}

/* ── Animated harbour traffic: tugboat circling, cargo ships drifting, buoys ── */
function MarineTraffic({ center, oceanY }: { center: THREE.Vector3; oceanY: number }) {
  const tug = useGLTF(MARINE.tug);
  const ship = useGLTF(MARINE.ship);
  const buoy = useGLTF(MARINE.buoy);
  const tugRef = useRef<THREE.Group>(null);
  const shipRefs = useRef<THREE.Group[]>([]);
  const buoyRefs = useRef<THREE.Group[]>([]);
  const tugClone = useMemo(() => tug.scene.clone(true), [tug.scene]);
  const shipClones = useMemo(() => [0, 1].map(() => ship.scene.clone(true)), [ship.scene]);
  const buoyPts = useMemo(() => [[205, 55], [-120, 205], [105, -205], [-205, -90], [232, -165]] as [number, number][], []);
  const buoyClones = useMemo(() => buoyPts.map(() => buoy.scene.clone(true)), [buoy.scene, buoyPts]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (tugRef.current) {
      const R = 215, a = t * 0.05;
      tugRef.current.position.set(center.x + Math.cos(a) * R, oceanY + Math.sin(t * 1.2) * 0.3, center.z + Math.sin(a) * R);
      tugRef.current.rotation.set(Math.sin(t * 1.1) * 0.04, -a - Math.PI / 2, Math.sin(t * 0.9) * 0.05);
    }
    shipRefs.current.forEach((g, i) => {
      if (!g) return;
      const speed = 9 + i * 5, span = 2600;
      const x = ((t * speed + i * 1300) % span) - span / 2;
      g.position.set(center.x + (i ? x : -x), oceanY + Math.sin(t * 0.5 + i) * 0.4, center.z + (i ? 760 : -880));
      g.rotation.set(0, i ? -Math.PI / 2 : Math.PI / 2, Math.sin(t * 0.4 + i) * 0.02);
    });
    buoyRefs.current.forEach((g, i) => {
      if (!g) return;
      g.position.y = oceanY + Math.sin(t * 1.6 + i * 1.3) * 0.35;
      g.rotation.z = Math.sin(t * 1.3 + i) * 0.12;
    });
  });
  return (
    <>
      <primitive object={tugClone} ref={tugRef} scale={1.4} />
      {shipClones.map((c, i) => <primitive key={i} object={c} ref={(el: THREE.Group) => { shipRefs.current[i] = el; }} scale={2.2} />)}
      {buoyClones.map((c, i) => (
        <primitive key={i} object={c} ref={(el: THREE.Group) => { buoyRefs.current[i] = el; }} position={[center.x + buoyPts[i][0], oceanY, center.z + buoyPts[i][1]]} scale={1.6} />
      ))}
    </>
  );
}

/* ── Distant industrial coastline silhouette ring (fog-faded horizon) ── */
function DistantCoast({ center, oceanY }: { center: THREE.Vector3; oceanY: number }) {
  const coast = useGLTF(MARINE.coast);
  const segs = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const ang = (i / 6) * Math.PI * 2 + 0.4;
    return { x: center.x + Math.cos(ang) * 2700, z: center.z + Math.sin(ang) * 2700, r: -ang + Math.PI / 2 };
  }), [center]);
  const clones = useMemo(() => segs.map(() => coast.scene.clone(true)), [coast.scene, segs]);
  return <>{clones.map((c, i) => <primitive key={i} object={c} position={[segs[i].x, oceanY, segs[i].z]} rotation={[0, segs[i].r, 0]} scale={1.6} />)}</>;
}

/* ──────────────────────────────────────────────────────────────────────────
   DOCK AGENTS — drop-in slot for rigged/animated workers & ground vehicles.
   The imported port is a static mesh, so add life with EXTERNAL rigged assets:
     1. Download GLBs (e.g. Mixamo "Walking" worker, a low-poly truck/forklift —
        Quaternius/Kenney CC0) and place them in  public/models/agents/.
     2. Add an entry below: { url, scale, speed, y, waypoints }. Waypoints are
        [x, z] offsets from the port centre; the agent loops the path, faces its
        heading and plays its first embedded animation clip via AnimationMixer.
   Empty by default → nothing loads until you add assets, so there is no 404 or
   perf cost. Example (uncomment after adding the file):
     { url: "/models/agents/worker_walk.glb", scale: 6, speed: 8, y: 0,
       waypoints: [[-30,-20],[30,-20],[30,20],[-30,20]] }
   ────────────────────────────────────────────────────────────────────────── */
type AgentSpec = { url: string; scale?: number; speed?: number; y?: number; waypoints: [number, number][] };
const AGENT_ASSETS: AgentSpec[] = [];

function DockAgent({ spec, center, baseY }: { spec: AgentSpec; center: THREE.Vector3; baseY: number }) {
  const { scene, animations } = useGLTF(spec.url);
  const group = useRef<THREE.Group>(null);
  const { actions, mixer } = useAnimations(animations, group);
  useEffect(() => { Object.values(actions)[0]?.reset().fadeIn(0.3).play(); }, [actions]);
  const pts = useMemo(() => spec.waypoints.map(([x, z]) => new THREE.Vector2(center.x + x, center.z + z)), [spec, center]);
  const seg = useMemo(() => { const L: number[] = []; let tot = 0; for (let i = 0; i < pts.length; i++) { tot += pts[i].distanceTo(pts[(i + 1) % pts.length]); L.push(tot); } return { L, tot }; }, [pts]);
  useFrame((s, dt) => {
    mixer.update(dt);
    const g = group.current; if (!g || pts.length < 2 || seg.tot === 0) return;
    const d = (s.clock.elapsedTime * (spec.speed ?? 6)) % seg.tot;
    let i = seg.L.findIndex((x) => x >= d); if (i < 0) i = 0;
    const prev = i === 0 ? 0 : seg.L[i - 1];
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const f = (d - prev) / Math.max(a.distanceTo(b), 0.001);
    g.position.set(a.x + (b.x - a.x) * f, baseY + (spec.y ?? 0), a.y + (b.y - a.y) * f);
    g.rotation.y = Math.atan2(b.x - a.x, b.y - a.y);
  });
  return <group ref={group}><primitive object={scene} scale={spec.scale ?? 1} /></group>;
}

function DockAgents({ center, baseY }: { center: THREE.Vector3; baseY: number }) {
  return <>{AGENT_ASSETS.map((spec, i) => <DockAgent key={i} spec={spec} center={center} baseY={baseY} />)}</>;
}

export function CargoPortScene({ variant = "dashboard" }: { variant?: Variant }) {
  const risk = variant === "risk";
  const portRef = useRef<THREE.Group | null>(null);
  const [oceanY, setOceanY] = useState(-6);
  const sun = useMemo(() => new THREE.Vector3(risk ? -260 : 300, 380, risk ? -120 : 220), [risk]);
  const center = useMemo(() => new THREE.Vector3(-7, 3, 44), []); // birds reference
  return (
    <Canvas
      dpr={TWIN_DPR}
      camera={{ position: [330, 250, 380], fov: risk ? 30 : 34, near: 1, far: 14000 }}
      gl={twinGL(risk ? 1.0 : 1.1)}
      shadows
    >
      <Sky distance={9000} sunPosition={[sun.x, sun.y, sun.z]} turbidity={risk ? 8 : 3} rayleigh={risk ? 3 : 1.4} mieCoefficient={TWIN_SKY.mieCoefficient} mieDirectionalG={TWIN_SKY.mieDirectionalG} />
      <fog attach="fog" args={[risk ? "#caa98f" : "#cdd9e6", 1800, 6000]} />
      {/* Open-daylight sky dome lighting (the harbour is outdoors, not in a forest)
          — lifts horizontal surfaces like the dark asphalt to a realistic grey. */}
      <hemisphereLight args={[risk ? "#ffe6cf" : "#eaf3ff", risk ? "#5a4a42" : "#586672", risk ? 1.5 : 1.9]} />
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[sun.x, sun.y, sun.z]} intensity={risk ? 2.6 : 2.3} color={risk ? "#ffcaa0" : "#fff4e0"} castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-near={1} shadow-camera-far={1600}
        shadow-camera-left={-340} shadow-camera-right={340} shadow-camera-top={340} shadow-camera-bottom={-340} shadow-bias={-0.0005}
      />
      {/* soft top fill (no shadow) to keep the dock/roads out of crush-black */}
      <directionalLight position={[0, 400, 0]} intensity={0.7} color="#eef4ff" />
      <Suspense fallback={null}>
        <Environment files={TWIN_HDRI} environmentIntensity={risk ? 1.2 : 1.4} />
        <Ocean
          deep={risk ? "#15455c" : "#15506b"} shallow={risk ? "#2f7e88" : "#2f93ad"}
          sky={risk ? "#d8c2aa" : "#bdd2e4"} sun={sun} y={oceanY}
        />
        <Port groupRef={portRef} />
        <AutoFit variant={variant} groupRef={portRef} onWaterLevel={setOceanY} />
        <MarineTraffic center={center} oceanY={oceanY} />
        <DistantCoast center={center} oceanY={oceanY} />
        <DockAgents center={center} baseY={center.y} />
        <Birds count={risk ? 9 : 6} center={center} />
      </Suspense>
      <OrbitControls
        {...TWIN_CONTROLS}
        autoRotate autoRotateSpeed={risk ? 0.22 : 0.3} maxPolarAngle={Math.PI / 2.08}
      />
    </Canvas>
  );
}
