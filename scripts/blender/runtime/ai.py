"""Phase 5E — AI layer context exporter."""

from __future__ import annotations

import random
from typing import Any, Dict


def build_ai_context(seed: int, districts: Dict[str, Any], district_intelligence: Dict[str, Any]) -> Dict[str, Any]:
    rng = random.Random(seed + 26001)
    districts_ai: Dict[str, Dict[str, Any]] = {}
    for district_id in districts:
        intel = district_intelligence.get("districts", {}).get(district_id, {})
        districts_ai[district_id] = {
            "summary": f"Operational {district_id.replace('_', ' ').title()} district with {intel.get('status', 'unknown')} status.",
            "capabilities": sorted({cap for cap in [
                "production", "logistics", "storage", "utilities", "inspection",
                "research", "administration", "maintenance",
            ] if rng.random() > 0.45}),
            "risks": sorted({risk for risk in [
                "equipment_failure", "power_outage", "road_closure",
                "container_congestion", "rail_blockage", "worker_shortage",
            ] if rng.random() > 0.7}),
            "dependencies": sorted({dep for dep in [
                "utilities", "rail", "roads", "logistics", "power",
                "water", "communications",
            ] if rng.random() > 0.55}),
            "kpis": {
                "throughput": round(max(0.0, rng.gauss(0.82, 0.12)), 3),
                "utilization": round(max(0.0, rng.gauss(0.76, 0.14)), 3),
                "downtimeRatio": round(max(0.0, rng.gauss(0.05, 0.03)), 3),
                "maintenanceBacklog": max(0, int(rng.gauss(3, 2))),
                "safetyIncidents": max(0, int(rng.gauss(0.3, 0.6))),
            },
        }

    return {
        "version": "2026.07.04",
        "seed": seed,
        "campusSummary": "Interconnected industrial ecosystem with manufacturing, logistics, utilities, and administration.",
        "districts": districts_ai,
        "globalRisks": sorted({risk for risk in [
            "power_outage", "flooding", "cyber_intrusion",
        ] if rng.random() > 0.8}),
    }
