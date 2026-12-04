"use client";

import dynamic from "next/dynamic";
import type { RiskIntelligenceFieldProps } from "./RiskIntelligenceField";

// Client-only React-Three-Fiber 3D risk field (WebGL canvas). Deferred so the
// Three.js stack stays out of the risk page's initial hydration payload.
const RiskIntelligenceFieldImpl = dynamic(
  () => import("./RiskIntelligenceField").then((m) => m.RiskIntelligenceField),
  { ssr: false },
);

export function RiskIntelligenceField(props: RiskIntelligenceFieldProps) {
  return <RiskIntelligenceFieldImpl {...props} />;
}
