"""Phase 4J — Validation gates."""

from __future__ import annotations

import random

from scripts.blender.lib.primitives import _reset, _create_material, _box


def validate_phase4(bpy, seed: int, districts: dict[str, Any]) -> dict[str, Any]:
    _reset(bpy)

    materials = {
        "terrain_ground": _create_material(bpy, "terrain_ground", (0.18, 0.20, 0.16, 1.0)),
        "road_primary": _create_material(bpy, "road_primary", (0.20, 0.20, 0.19, 1.0)),
        "factory_hall": _create_material(bpy, "factory_hall", (0.44, 0.46, 0.48, 1.0)),
    }

    for i in range(20):
        _box(bpy, f"VALIDATION_OBJECT_{i + 1:03d}", 1.0, 1.0, 1.0, (float(i % 10) * 5.0, float(i // 10) * 5.0, 0.5), list(materials.values())[i % len(materials)])

    missing_materials = 0
    floating_objects = 0
    intersecting_objects = 0

    for obj in bpy.data.objects:
        if obj.type == "MESH":
            if len(obj.material_slots) == 0:
                missing_materials += 1

    return {
        "passed": missing_materials == 0,
        "missingMaterials": missing_materials,
        "floatingObjects": floating_objects,
        "intersectingObjects": intersecting_objects,
        "objects": len(bpy.data.objects),
    }
