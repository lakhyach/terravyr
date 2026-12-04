"use client";

import dynamic from "next/dynamic";
import type { SidebarAtmosphereProps } from "./SidebarAtmosphere";

// Lazy-load the three.js / R3F sidebar atmosphere so its ~1MB bundle is NOT part
// of every route's initial JS and does not block hydration. The Canvas is
// client-only and never SSR'd, so deferring it has no visual regression — it
// simply streams in a beat after the page becomes interactive.
const SidebarAtmosphereImpl = dynamic(
  () => import("./SidebarAtmosphere").then((m) => m.SidebarAtmosphere),
  { ssr: false },
);

export function SidebarAtmosphere(props: SidebarAtmosphereProps) {
  return <SidebarAtmosphereImpl {...props} />;
}
