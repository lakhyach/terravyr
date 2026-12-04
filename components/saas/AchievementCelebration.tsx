"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Achievement Celebration (DELIGHT 3.4 / feature 11.5)
 * Triggers a confetti animation + toast when a milestone is reached.
 *
 * Milestones:
 * - Any supplier reaches 100% evidence (supplierId prop)
 * - Workspace reaches 90%+ readiness (workspaceReadiness prop)
 *
 * Uses CSS canvas animation only — no external confetti library required.
 */
type Props = {
  workspaceReadiness?: number;
  supplierName?: string;
  milestoneKey: string; // unique key, e.g. "supplier:supplier_id:100" or "workspace:90"
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
};

const COLORS = ["#14532d", "#16a34a", "#4ade80", "#f0fdf4", "#fbbf24", "#fff"];

function randomBetween(a: number, b: number) {
  return a + Math.random() * (b - a);
}

export function AchievementCelebration({ workspaceReadiness, supplierName, milestoneKey }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState("");
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const seenKey = `terravyr_achievement_${milestoneKey}`;
    const seen = localStorage.getItem(seenKey);
    if (seen) return;

    const shouldCelebrate =
      (supplierName) ||
      (workspaceReadiness !== undefined && workspaceReadiness >= 90);

    if (!shouldCelebrate) return;

    localStorage.setItem(seenKey, "1");

    if (supplierName) {
      setMessage(`🎉 ${supplierName} is now fully compliant!`);
    } else {
      setMessage(`🎉 ${workspaceReadiness}% workspace readiness — outstanding progress!`);
    }

    setVisible(true);
  }, [milestoneKey, supplierName, workspaceReadiness]);

  useEffect(() => {
    if (!visible || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Spawn particles
    particlesRef.current = Array.from({ length: 120 }, () => ({
      x: randomBetween(canvas.width * 0.2, canvas.width * 0.8),
      y: -10,
      vx: randomBetween(-3, 3),
      vy: randomBetween(2, 6),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: randomBetween(4, 10),
      rotation: randomBetween(0, 360),
      rotationSpeed: randomBetween(-5, 5),
      opacity: 1,
    }));

    let frame = 0;
    function animate() {
      ctx!.clearRect(0, 0, canvas.width, canvas.height);
      frame++;

      particlesRef.current = particlesRef.current.filter(p => p.opacity > 0);

      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08; // gravity
        p.rotation += p.rotationSpeed;
        if (frame > 60) p.opacity -= 0.015;

        ctx!.save();
        ctx!.globalAlpha = Math.max(0, p.opacity);
        ctx!.translate(p.x, p.y);
        ctx!.rotate((p.rotation * Math.PI) / 180);
        ctx!.fillStyle = p.color;
        ctx!.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx!.restore();
      }

      if (particlesRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setVisible(false);
      }
    }

    rafRef.current = requestAnimationFrame(animate);

    const timeout = setTimeout(() => setVisible(false), 5000);

    return () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(timeout);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <>
      {/* Full-screen canvas for confetti */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-50"
        aria-hidden="true"
      />

      {/* Toast notification */}
      <div
        className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 transform animate-bounce-once"
        role="status"
      >
        <div className="rounded-full border border-green-200 bg-green-950 px-6 py-3 shadow-2xl">
          <p className="text-sm font-bold text-white">{message}</p>
        </div>
      </div>
    </>
  );
}
