"""Phase 3G — Utilities district."""

from __future__ import annotations



from scripts.blender.lib.primitives import _reset, _create_material, _box


def build_utilities(bpy, seed: int, masterplan_override=None) -> dict:
    _reset(bpy)

    substation = _create_material(bpy, "substation", (0.32, 0.34, 0.38, 1.0))
    transformer = _create_material(bpy, "transformer", (0.42, 0.42, 0.40, 1.0))
    tank_mat = _create_material(bpy, "cooling_tank", (0.35, 0.45, 0.50, 1.0))
    pipe_mat = _create_material(bpy, "pipe_rack", (0.30, 0.32, 0.36, 1.0))
    solar_mat = _create_material(bpy, "solar_panel", (0.22, 0.28, 0.45, 1.0))
    wind_mat = _create_material(bpy, "wind_turbine", (0.55, 0.55, 0.58, 1.0))

    cx, cy = -15.0, -40.0
    _box(bpy, "SUBSTATION_PRIMARY_001", 14.0, 10.0, 3.5, (cx - 10.0, cy - 8.0, 1.75), substation)
    _box(bpy, "TRANSFORMER_BANK_001", 6.0, 6.0, 2.5, (cx + 5.0, cy + 3.0, 1.25), transformer)
    _box(bpy, "SWITCHYARD_001", 18.0, 14.0, 0.3, (cx - 12.0, cy + 12.0, 0.15), _create_material(bpy, "switchyard", (0.25, 0.25, 0.28, 1.0)))
    _box(bpy, "COOLING_TOWER_UTIL_001", 8.0, 8.0, 10.0, (cx + 22.0, cy - 15.0, 5.0), tank_mat)
    _box(bpy, "STORAGE_TANK_001", 6.0, 6.0, 5.0, (cx + 35.0, cy - 5.0, 2.5), tank_mat)

    for p in range(12):
        px = cx + 8.0 + p * 2.2
        py = cy + 18.0 + (p % 2) * 4.0
        _box(bpy, f"PIPE_RACK_{p + 1:03d}", 1.8, 0.25, 2.0, (px, py, 1.0), pipe_mat)

    for s in range(20):
        sx = cx - 25.0 + (s % 5) * 12.0
        sy = cy - 38.0 + (s // 5) * 8.0
        _box(bpy, f"SOLAR_PANEL_{s + 1:03d}", 6.0, 2.5, 0.1, (sx, sy, 0.05), solar_mat)

    for t in range(3):
        tx = cx + 45.0 + t * 12.0
        ty = cy + 30.0
        _cylinder(bpy, f"WIND_TURBINE_TOWER_{t + 1:03d}", 1.2, 25.0, (tx, ty, 12.5), wind_mat)
        _box(bpy, f"WIND_TURBINE_NACELLE_{t + 1:03d}", 3.0, 1.5, 1.2, (tx, ty, 25.5), wind_mat)

    _box(bpy, "UTILITY_ACCESS_ROAD_001", 20.0, 3.0, 0.08, (cx, cy - 28.0, 0.10), _create_material(bpy, "util_access", (0.24, 0.24, 0.23, 1.0)))
    _box(bpy, "UTILITY_MAINTENANCE_001", 6.0, 4.0, 2.8, (cx - 35.0, cy - 20.0, 1.4), transformer)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
