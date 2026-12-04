"""Phase 4B — PBR-style material overrides."""

from __future__ import annotations


def build_pbr_overrides(bpy, seed: int) -> dict:
    overrides = [
        ("terrain_ground", (0.18, 0.20, 0.16, 1.0)),
        ("terrain_riverbed", (0.20, 0.17, 0.15, 1.0)),
        ("terrain_water", (0.08, 0.22, 0.35, 1.0)),
        ("terrain_shore", (0.22, 0.24, 0.20, 1.0)),
        ("terrain_embankment", (0.28, 0.26, 0.22, 1.0)),
        ("terrain_retaining_wall", (0.35, 0.32, 0.28, 1.0)),
        ("road_primary", (0.20, 0.20, 0.19, 1.0)),
        ("road_secondary", (0.21, 0.21, 0.20, 1.0)),
        ("road_collector", (0.22, 0.22, 0.21, 1.0)),
        ("road_marking", (0.95, 0.95, 0.90, 1.0)),
        ("road_curb", (0.35, 0.35, 0.34, 1.0)),
        ("road_guardrail", (0.25, 0.28, 0.32, 1.0)),
        ("road_intersection", (0.24, 0.24, 0.23, 1.0)),
        ("rail_track", (0.14, 0.14, 0.14, 1.0)),
        ("rail_sleeper", (0.28, 0.24, 0.20, 1.0)),
        ("rail_switch", (0.45, 0.38, 0.28, 1.0)),
        ("rail_buffer", (0.28, 0.28, 0.30, 1.0)),
        ("factory_hall", (0.44, 0.46, 0.48, 1.0)),
        ("factory_roof", (0.22, 0.36, 0.42, 1.0)),
        ("warehouse_primary", (0.48, 0.48, 0.46, 1.0)),
        ("substation", (0.32, 0.34, 0.38, 1.0)),
        ("transformer", (0.42, 0.42, 0.40, 1.0)),
        ("solar_panel", (0.22, 0.28, 0.45, 1.0)),
        ("wind_turbine", (0.55, 0.55, 0.58, 1.0)),
        ("tree_trunk", (0.35, 0.22, 0.12, 1.0)),
        ("tree_leaves", (0.10, 0.26, 0.10, 1.0)),
        ("beacon_light", (1.0, 0.20, 0.05, 1.0)),
    ]

    count = {
        "materials": 0,
        "textures": 0,
        "animations": 0,
        "nodes": 0,
    }
    for name, color in overrides:
        mat = bpy.data.materials.get(name)
        if mat is None:
            mat = bpy.data.materials.new(name)
            count["materials"] += 1
        mat.diffuse_color = color
        count["nodes"] += 1

    return count
