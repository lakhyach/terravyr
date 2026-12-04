"use client";

import dynamic from "next/dynamic";
import type { OperationalIntelligenceSpaceProps } from "./OperationalIntelligenceSpace";

// Lazy-load the React-Three-Fiber 3D operational intelligence scene. It is
// client-only (WebGL canvas), so it is never SSR'd — deferring it keeps the
// ~Three.js stack out of the dashboard's initial hydration payload.
const OperationalIntelligenceSpaceImpl = dynamic(
  () => import("./OperationalIntelligenceSpace").then((m) => m.OperationalIntelligenceSpace),
  { ssr: false },
);

export function OperationalIntelligenceSpace(props: OperationalIntelligenceSpaceProps) {
  return <OperationalIntelligenceSpaceImpl {...props} />;
}
