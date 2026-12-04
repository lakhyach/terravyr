"use client";

/**
 * Legacy compatibility wrapper.
 *
 * The campus is now authored exclusively in `scripts/blender/build_twin.py`
 * and exported to `public/terravyr_twin.glb`. This component remains only to
 * avoid breaking any dormant imports while the old handcrafted React campus is
 * retired. It intentionally delegates to the shared GLB viewer and contains no
 * independent layout logic.
 */

import { IndustrialModelScene } from "@/components/saas/IndustrialModelScene";

export type EcoNode = {
  id: string;
  name: string;
  country: string;
  commodity: string;
  tier: string;
  score: number;
  evidence: number;
  detail?: string;
};

type Variant = "dashboard" | "risk";

export function IndustrialEcosystemScene(_: {
  nodes: EcoNode[];
  variant?: Variant;
  onHoverNode?: (n: EcoNode | null) => void;
  onSelectNode?: (n: EcoNode) => void;
}) {
  return <IndustrialModelScene />;
}
