"""Phase 3E — Industrial manufacturing campus."""

from __future__ import annotations

import random
import math

from scripts.blender.lib.primitives import _reset, _create_material, _box, _cylinder


def build_manufacturing(bpy, seed: int, masterplan_override=None) -> dict:
    rng = random.Random(seed + 3001)
    _reset(bpy)

    hall_mat = _create_material(bpy, "factory_hall", (0.44, 0.46, 0.48, 1.0))
    roof_mat = _create_material(bpy, "factory_roof", (0.22, 0.36, 0.42, 1.0))
    boiler_mat = _create_material(bpy, "boiler_house", (0.28, 0.30, 0.33, 1.0))
    silo_mat = _create_material(bpy, "silo", (0.50, 0.48, 0.44, 1.0))
    cooling_mat = _create_material(bpy, "cooling_tower", (0.45, 0.48, 0.50, 1.0))
    workshop_mat = _create_material(bpy, "maintenance_workshop", (0.40, 0.40, 0.40, 1.0))
    door_mat = _create_material(bpy, "loading_dock_door", (0.55, 0.30, 0.25, 1.0))

    zones = [("manufacturing", -35.0, 10.0), ("admin", 15.0, -20.0)]
    idx = 0
    for zone, cx, cy in zones:
        zrng = random.Random(seed + idx * 251 + 99)

        for i in range(4):
            hx = cx + zrng.uniform(-18.0, 18.0)
            hy = cy + zrng.uniform(-18.0, 18.0)
            width = 16.0 + zrng.uniform(0.0, 8.0)
            depth = 10.0 + zrng.uniform(0.0, 6.0)
            height = 7.0 + i * 1.6 if zone == "manufacturing" else 5.0
            _box(bpy, f"PRODUCTION_HALL_{zone.upper()}_{i + 1:03d}", width, depth, height, (hx, hy, height / 2), hall_mat)
            _box(bpy, f"PRODUCTION_ROOF_{zone.upper()}_{i + 1:03d}", width + 0.5, depth + 0.5, 0.3, (hx, hy, height + 0.2), roof_mat)
            _box(bpy, f"LOADING_DOCK_{zone.upper()}_{i + 1:03d}", 3.0, 0.2, 3.2, (hx, hy + depth / 2 + 0.15, 1.6), door_mat)

            if i < 2:
                _cylinder(bpy, f"CHIMNEY_{zone.upper()}_{i + 1:03d}", 0.8 + zrng.uniform(0.0, 0.3), 8.0 + zrng.uniform(0.0, 3.0), (hx + zrng.uniform(-6.0, 6.0), hy - 3.0, 4.0), _create_material(bpy, "chimney", (0.18, 0.18, 0.18, 1.0)))

        if zone == "manufacturing":
            _box(bpy, "BOILER_HOUSE_001", 8.0, 6.0, 5.0, (cx - 14.0, cy - 8.0, 2.5), boiler_mat)
            for s in range(3):
                _cylinder(bpy, f"SILO_001_{s + 1:03d}", 1.6, 9.0 + s * 1.5, (cx + 22.0, cy + 18.0 + s * 4.0, 4.5), silo_mat)
            _box(bpy, "COOLING_TOWER_001", 7.0, 7.0, 12.0, (cx + 12.0, cy - 22.0, 6.0), cooling_mat)
            _box(bpy, "PIPE_BRIDGE_001", 20.0, 1.0, 0.6, (cx - 4.0, cy + 12.0, 5.0), _create_material(bpy, "pipe_bridge", (0.35, 0.35, 0.40, 1.0)))
            _box(bpy, "MAINTENANCE_WORKSHOP_001", 10.0, 6.0, 4.0, (cx + 25.0, cy - 12.0, 2.0), workshop_mat)
            _box(bpy, "SERVICE_ROAD_INTERNAL_001", 22.0, 3.5, 0.08, (cx + 5.0, cy + 8.0, 0.02), _create_material(bpy, "service_road", (0.24, 0.24, 0.23, 1.0)))

        idx += 1

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
