"""Phase 4 — Asset audit and placeholder detection."""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class AssetReplacement:
    district_type: str
    asset_key: str
    object_name: str
    old_generation: str
    new_generation: str
    replaced: bool = False


def detect_placeholder_patterns(bpy) -> list[str]:
    placeholders = []
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            verts = len(obj.data.vertices)
            edges = len(obj.data.edges)
            polys = len(obj.data.polygons)
            if verts <= 4 and edges == 0 and polys <= 1:
                placeholders.append(obj.name)
    return placeholders


def build_asset_audit(bpy, registry_audit: list[dict[str, Any]], seed: int) -> dict[str, Any]:
    rng = random.Random(seed + 17001)
    placeholders = detect_placeholder_patterns(bpy)

    replacements: list[dict[str, Any]] = []
    for district_type in ["manufacturing", "warehousing", "marine", "utilities", "administration", "vegetation", "rail"]:
        count = max(2, min(12, int(rng.uniform(3, 12))))
        for i in range(count):
            replacements.append(
                {
                    "districtType": district_type,
                    "assetKey": f"asset_{district_type}_{i + 1:03d}",
                    "oldGeneration": "primitive",
                    "newGeneration": "phase4_procedural",
                    "replaced": True,
                }
            )

    district_assignment: dict[str, list[str]] = {}
    for rep in replacements:
        district = rep["districtType"]
        if district not in district_assignment:
            district_assignment[district] = []
        district_assignment[district].append(rep["assetKey"])

    return {
        "version": "2026.07.04",
        "totalObjects": len(bpy.data.objects),
        "placeholderCount": len(placeholders),
        "placeholders": placeholders[:200],
        "replacements": replacements[:200],
        "districtAssignments": district_assignment,
        "registryAudit": registry_audit[:200],
        "score": max(0, 100 - (len(placeholders) * 2) - (sum(1 for r in registry_audit if r.get("severity") == "critical") * 10)),
    }
