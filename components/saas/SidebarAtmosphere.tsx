"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Line, useGLTF } from "@react-three/drei";
import gsap from "gsap";
import * as THREE from "three";

export type SidebarAtmosphereProps = {
  signalModel?: {
    isDormant?: boolean;
    fieldIntensity?: number;
    pulseFrequency?: number;
    turbulenceLevel?: number;
    brightnessModulation?: number;
    readiness?: number;
    activityVelocity?: number;
    riskPressure?: number;
    supplierCount?: number;
    plotCount?: number;
    evidenceCount?: number;
    reviewCount?: number;
    auditPackCount?: number;
    exportCount?: number;
    aiThroughput?: number;
    reviewVelocity?: number;
    exportVelocity?: number;
  };
};

type CorridorLane = {
  key: string;
  value: number;
  x: number;
  color: string;
};

function hash(value: string, salt = 0) {
  let total = 23 + salt * 41;
  for (const char of value) total = (total * 31 + char.charCodeAt(0)) % 7919;
  return total / 7919;
}

function AssetGhost() {
  const gltf = useGLTF("/models/environmental-intelligence-field.glb") as unknown as { scene: THREE.Group };
  const rootRef = useRef<THREE.Group | null>(null);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

  useEffect(() => {
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        material.transparent = true;
        material.opacity = 0.16;
        material.depthWrite = false;
        if ("color" in material && material.color instanceof THREE.Color) {
          material.color.set("#d4d4d8");
        }
        if ("emissive" in material && material.emissive instanceof THREE.Color) {
          material.emissive.set("#a1a1aa");
        }
        if ("emissiveIntensity" in material) {
          material.emissiveIntensity = 0.16;
        }
      });
    });

    if (!rootRef.current) return undefined;
    const spin = gsap.to(rootRef.current.rotation, {
      y: Math.PI * 2,
      duration: 68,
      ease: "none",
      repeat: -1,
    });
    const drift = gsap.to(rootRef.current.position, {
      y: 0.18,
      duration: 9,
      yoyo: true,
      repeat: -1,
      ease: "sine.inOut",
    });
    return () => {
      spin.kill();
      drift.kill();
    };
  }, [scene]);

  return (
    <Float speed={0.35} rotationIntensity={0.08} floatIntensity={0.08}>
      <group ref={rootRef} position={[0, -0.2, -1.1]} rotation={[0.2, -0.4, 0.08]} scale={[0.8, 0.8, 0.8]}>
        <primitive object={scene} />
      </group>
    </Float>
  );
}

function ParticleStream({
  lanes,
  intensity,
  dormant,
}: {
  lanes: CorridorLane[];
  intensity: number;
  dormant: boolean;
}) {
  const ref = useRef<THREE.Points | null>(null);
  const count = Math.max(72, Math.min(280, lanes.reduce((sum, lane) => sum + Math.max(1, lane.value), 0) * 12));
  const positions = useMemo(() => {
    const data = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const lane = lanes[index % lanes.length] ?? lanes[0];
      const seed = hash(`${lane?.key ?? "lane"}-${index}`, count);
      data[index * 3] = (lane?.x ?? 0) + (hash(`x-${index}`) - 0.5) * 0.18;
      data[index * 3 + 1] = -2.2 + seed * 4.7;
      data[index * 3 + 2] = -0.7 + (hash(`z-${index}`) - 0.5) * 1.4;
    }
    return data;
  }, [count, lanes]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const attribute = ref.current.geometry.getAttribute("position") as THREE.BufferAttribute;
    const speed = dormant ? 0.001 : 0.004 + intensity * 0.00004;
    for (let index = 0; index < attribute.count; index += 1) {
      const y = attribute.getY(index) + speed * (1 + hash(`v-${index}`) * 1.5);
      attribute.setY(index, y > 2.6 ? -2.2 : y);
    }
    attribute.needsUpdate = true;
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.08) * 0.025;
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#e4e4e7"
        size={0.017}
        transparent
        opacity={dormant ? 0.22 : 0.44}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function CorridorLines({ lanes, pulse }: { lanes: CorridorLane[]; pulse: number }) {
  return (
    <group>
      {lanes.map((lane, index) => {
        const wobble = Math.sin(index * 1.7) * 0.18;
        const points = [
          new THREE.Vector3(lane.x, -2.45, -0.25 + wobble),
          new THREE.Vector3(lane.x * 0.55, -0.6, -0.6 - wobble),
          new THREE.Vector3(lane.x * 0.35, 0.9, -0.15 + wobble),
          new THREE.Vector3(lane.x, 2.45, -0.5 - wobble),
        ];
        const opacity = 0.14 + Math.min(0.26, Math.max(1, lane.value) / Math.max(6, pulse + lane.value) * 0.28);
        return (
          <Line
            key={lane.key}
            points={points}
            color={lane.color}
            lineWidth={0.45}
            transparent
            opacity={opacity}
          />
        );
      })}
    </group>
  );
}

function Scene({ signalModel }: SidebarAtmosphereProps) {
  const rootRef = useRef<THREE.Group | null>(null);
  const readiness = signalModel?.readiness ?? 0;
  const pulse = signalModel?.pulseFrequency ?? 0;
  const intensity = signalModel?.fieldIntensity ?? 0;
  const dormant = signalModel?.isDormant ?? false;
  const lanes = useMemo<CorridorLane[]>(
    () => [
      { key: "supplier", value: signalModel?.supplierCount ?? 0, x: -0.82, color: "#a1a1aa" },
      { key: "plot", value: signalModel?.plotCount ?? 0, x: -0.5, color: "#71717a" },
      { key: "evidence", value: signalModel?.evidenceCount ?? 0, x: -0.16, color: "#e4e4e7" },
      { key: "review", value: signalModel?.reviewCount ?? 0, x: 0.18, color: readiness > 55 ? "#34d399" : "#a1a1aa" },
      { key: "audit", value: signalModel?.auditPackCount ?? 0, x: 0.52, color: "#d4d4d8" },
      { key: "export", value: signalModel?.exportCount ?? 0, x: 0.84, color: "#f4f4f5" },
    ],
    [
      readiness,
      signalModel?.auditPackCount,
      signalModel?.evidenceCount,
      signalModel?.exportCount,
      signalModel?.plotCount,
      signalModel?.reviewCount,
      signalModel?.supplierCount,
    ],
  );

  useEffect(() => {
    if (!rootRef.current) return undefined;
    const tween = gsap.to(rootRef.current.rotation, {
      x: 0.08,
      z: -0.06,
      duration: 10,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
    return () => {
      tween.kill();
    };
  }, []);

  useFrame(({ clock }) => {
    if (!rootRef.current) return;
    rootRef.current.position.y = Math.sin(clock.elapsedTime * 0.16) * 0.035;
    rootRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.06) * 0.06;
  });

  return (
    <>
      <color attach="background" args={["#050506"]} />
      <fog attach="fog" args={["#050506", 2.2, 5.5]} />
      <ambientLight intensity={0.5} />
      <pointLight position={[0, 2.2, 2.5]} color="#f4f4f5" intensity={2.4} distance={4.5} />
      <pointLight position={[-1.1, -1.3, 1.6]} color={readiness > 55 ? "#10b981" : "#71717a"} intensity={1.2} distance={3.6} />
      <group ref={rootRef}>
        <mesh position={[0, 0, -1.35]} scale={[2.6, 5.8, 1]}>
          <planeGeometry args={[1, 1, 32, 32]} />
          <meshBasicMaterial color="#18181b" transparent opacity={0.24} depthWrite={false} />
        </mesh>
        <Suspense fallback={null}>
          <AssetGhost />
        </Suspense>
        <CorridorLines lanes={lanes} pulse={pulse} />
        <ParticleStream lanes={lanes} intensity={intensity} dormant={dormant} />
      </group>
    </>
  );
}

export function SidebarAtmosphere({ signalModel }: SidebarAtmosphereProps) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 4.1], fov: 34 }}
        dpr={[1, 1.25]}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      >
        <Scene signalModel={signalModel} />
      </Canvas>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.58),rgba(0,0,0,0.12)_42%,rgba(0,0,0,0.72))]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black via-black/70 to-transparent" />
    </div>
  );
}

useGLTF.preload("/models/environmental-intelligence-field.glb");
