"""Phase 3F — Warehouse campus with logistics courts."""

from __future__ import annotations

import random
import math

from scripts.blender.lib.primitives import _reset, _create_material, _box


def build_warehouses(bpy, seed: int, masterplan_override=None) -> dict:
    _reset(bpy)

    wh_mat = _create_material(bpy, "warehouse_primary", (0.48, 0.48, 0.46, 1.0))
    court_mat = _create_material(bpy, "loading_court", (0.22, 0.22, 0.21, 1.0))
    gate_mat = _create_material(bpy, "security_gate", (0.38, 0.38, 0.36, 1.0))
    office_mat = _create_material(bpy, "logistics_office", (0.46, 0.44, 0.42, 1.0))
    door_mat = _create_material(bpy, "warehouse_door", (0.55, 0.30, 0.25, 1.0))

    cx, cy = -25.0, 25.0
    for i in range(3):
        wx = cx + i * 10.0
        for j in range(2):
            wy = cy + j * 9.0
            _box(bpy, f"WAREHOUSE_{i + 1:03d}_{j + 1:02d}", 8.0, 6.0, 5.5, (wx, wy, 2.75), wh_mat)
            _box(bpy, f"WAREHOUSE_DOOR_{i + 1:03d}_{j + 1:02d}", 2.0, 0.2, 3.0, (wx, wy - 3.2, 1.5), door_mat)

    _box(bpy, "CROSS_DOCK_001", 20.0, 8.0, 4.5, (cx - 12.0, cy - 10.0, 2.25), wh_mat)
    _box(bpy, "LOADING_COURT_001", 25.0, 12.0, 0.08, (cx - 12.0, cy - 20.0, 0.10), court_mat)
    _box(bpy, "TRAILER_STAGING_001", 30.0, 16.0, 0.08, (cx - 15.0, cy - 32.0, 0.10), court_mat)
    _box(bpy, "TRUCK_PARKING_001", 28.0, 20.0, 0.08, (cx + 18.0, cy - 25.0, 0.10), court_mat)
    _box(bpy, "FORKLIFT_LANE_001", 10.0, 2.0, 0.08, (cx + 5.0, cy - 5.0, 0.10), _create_material(bpy, "forklift_lane", (0.30, 0.28, 0.28, 1.0)))
    _box(bpy, "SECURITY_GATE_001", 5.0, 1.0, 2.2, (cx + 5.0, cy - 40.0, 1.1), gate_mat)
    _box(bpy, "LOGISTICS_OFFICE_001", 6.0, 4.0, 3.5, (cx - 2.0, cy + 8.0, 1.75), office_mat)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
