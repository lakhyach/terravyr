"use client";

import { useEffect, useRef } from "react";
import { Mesh, Program, Renderer, Triangle } from "ogl";

const DEFAULT_BASE_COLOR = [0.055, 0.055, 0.066];

export default function LiquidChrome({
  baseColor = DEFAULT_BASE_COLOR,
  speed = 0.24,
  amplitude = 0.22,
  frequencyX = 2.2,
  frequencyY = 2.8,
  interactive = false,
  ...props
}) {
  const containerRef = useRef(null);
  const baseColorKey = Array.isArray(baseColor) ? baseColor.join(",") : DEFAULT_BASE_COLOR.join(",");

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const container = containerRef.current;
    const resolvedBaseColor = baseColorKey.split(",").map((channel) => Number(channel) || 0);
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const renderer = new Renderer({
      alpha: true,
      antialias: true,
      dpr: Math.min(window.devicePixelRatio || 1, 1.35),
    });
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);

    const vertexShader = `
      attribute vec2 position;
      attribute vec2 uv;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `;

    const fragmentShader = `
      precision highp float;
      uniform float uTime;
      uniform vec3 uResolution;
      uniform vec3 uBaseColor;
      uniform float uAmplitude;
      uniform float uFrequencyX;
      uniform float uFrequencyY;
      uniform vec2 uMouse;
      uniform float uVelocity;
      uniform float uHover;
      varying vec2 vUv;

      vec4 renderImage(vec2 uvCoord) {
        vec2 fragCoord = uvCoord * uResolution.xy;
        vec2 uv = (2.0 * fragCoord - uResolution.xy) / min(uResolution.x, uResolution.y);
        float activeAmplitude = uAmplitude * (1.0 + uHover * 0.2 + uVelocity * 0.36);

        for (float i = 1.0; i < 10.0; i++) {
          uv.x += activeAmplitude / i * cos(i * uFrequencyX * uv.y + uTime + uMouse.x * 3.14159);
          uv.y += activeAmplitude / i * cos(i * uFrequencyY * uv.x + uTime + uMouse.y * 3.14159);
        }

        vec2 diff = uvCoord - uMouse;
        float dist = length(diff);
        float cursorEnergy = uHover * (0.24 + uVelocity * 2.0);
        float falloff = exp(-dist * mix(24.0, 10.0, clamp(cursorEnergy, 0.0, 1.0)));
        float ripple = sin((11.0 + uVelocity * 9.0) * dist - uTime * (2.0 + uVelocity * 2.4)) * (0.018 + cursorEnergy * 0.05);
        uv += (diff / (dist + 0.0001)) * ripple * falloff;
        uv -= diff * falloff * cursorEnergy * 0.035;

        float wave = abs(sin(uTime - uv.y - uv.x));
        vec3 chrome = uBaseColor / max(wave, 0.24);
        vec3 graphite = vec3(0.018, 0.018, 0.024);
        vec3 highlight = vec3(0.86, 0.87, 0.9) * smoothstep(0.94, 1.0, 1.0 - wave) * 0.42;
        vec3 color = mix(graphite, chrome, 0.66) + highlight;
        color = vec3(color.r * 0.92, color.g * 0.94, color.b);
        return vec4(color, 1.0);
      }

      void main() {
        vec4 col = vec4(0.0);
        int samples = 0;
        for (int i = -1; i <= 1; i++) {
          for (int j = -1; j <= 1; j++) {
            vec2 offset = vec2(float(i), float(j)) * (1.0 / min(uResolution.x, uResolution.y));
            col += renderImage(vUv + offset);
            samples++;
          }
        }
        gl_FragColor = col / float(samples);
      }
    `;

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: vertexShader,
      fragment: fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uResolution: {
          value: new Float32Array([gl.canvas.width, gl.canvas.height, 1]),
        },
        uBaseColor: { value: new Float32Array(resolvedBaseColor) },
        uAmplitude: { value: amplitude },
        uFrequencyX: { value: frequencyX },
        uFrequencyY: { value: frequencyY },
        uMouse: { value: new Float32Array([0.5, 0.5]) },
        uVelocity: { value: 0 },
        uHover: { value: 0 },
      },
    });
    const mesh = new Mesh(gl, { geometry, program });
    const targetMouse = new Float32Array([0.5, 0.5]);
    let hoverTarget = 0;
    let hover = 0;
    let velocity = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const parentRect = container.parentElement?.getBoundingClientRect();
      const width = Math.max(rect.width || parentRect?.width || container.offsetWidth, 1);
      const height = Math.max(rect.height || parentRect?.height || container.offsetHeight, 1);
      renderer.setSize(width, height);
      const resUniform = program.uniforms.uResolution.value;
      resUniform[0] = gl.canvas.width;
      resUniform[1] = gl.canvas.height;
      resUniform[2] = gl.canvas.width / Math.max(gl.canvas.height, 1);
    };

    const pointerTarget = interactive
      ? container.closest("[data-liquid-chrome-mounted='true']") || container.parentElement || container
      : container;

    const handlePointerMove = (event) => {
      hoverTarget = 1;
      const rect = container.getBoundingClientRect();
      const nextX = (event.clientX - rect.left) / Math.max(rect.width, 1);
      const nextY = 1 - (event.clientY - rect.top) / Math.max(rect.height, 1);
      const dx = nextX - targetMouse[0];
      const dy = nextY - targetMouse[1];
      targetMouse[0] = Math.min(Math.max(nextX, 0), 1);
      targetMouse[1] = Math.min(Math.max(nextY, 0), 1);
      velocity = Math.min(1, velocity + Math.hypot(dx, dy) * 1.45);
      container.dataset.pointerState = "active";
    };

    const handlePointerEnter = () => {
      hoverTarget = 1;
      container.dataset.pointerState = "hover";
    };

    const handlePointerLeave = () => {
      hoverTarget = 0;
      targetMouse[0] = 0.5;
      targetMouse[1] = 0.5;
      container.dataset.pointerState = "idle";
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();
    container.appendChild(gl.canvas);

    if (interactive) {
      pointerTarget.addEventListener("pointerenter", handlePointerEnter, { passive: true });
      pointerTarget.addEventListener("pointermove", handlePointerMove, { passive: true });
      pointerTarget.addEventListener("pointerleave", handlePointerLeave, { passive: true });
    }

    let animationId = 0;
    let lastRender = -Infinity;
    // 30fps cap: the liquid shader animates slowly (speed≈0.24), so 30fps is
    // visually identical to 60fps while halving per-card GPU/CPU render work.
    // This matters because each green card mounts its own LiquidChrome instance.
    const FRAME_INTERVAL = 1000 / 30;
    const render = (time = 0) => {
      if (!reducedMotion) {
        animationId = requestAnimationFrame(render);
        if (time - lastRender < FRAME_INTERVAL) return;
        lastRender = time;
      }
      const mouseUniform = program.uniforms.uMouse.value;
      const follow = interactive ? 0.13 : 0.024;
      mouseUniform[0] += (targetMouse[0] - mouseUniform[0]) * follow;
      mouseUniform[1] += (targetMouse[1] - mouseUniform[1]) * follow;
      hover += (hoverTarget - hover) * 0.12;
      velocity *= 0.9;
      program.uniforms.uHover.value = hover;
      program.uniforms.uVelocity.value = Math.min(1, velocity);
      program.uniforms.uTime.value = (reducedMotion ? 0 : time * 0.001 * speed);
      renderer.render({ scene: mesh });
    };
    animationId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      pointerTarget.removeEventListener("pointerenter", handlePointerEnter);
      pointerTarget.removeEventListener("pointermove", handlePointerMove);
      pointerTarget.removeEventListener("pointerleave", handlePointerLeave);
      if (gl.canvas.parentElement === container) {
        container.removeChild(gl.canvas);
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [amplitude, baseColorKey, frequencyX, frequencyY, interactive, speed]);

  return <div ref={containerRef} className="liquidChrome-container" {...props} />;
}
