"""Phase 3K — Atmosphere and environmental effects."""

from __future__ import annotations

import random

from scripts.blender.lib.primitives import _reset, _create_material, _box


def build_lighting(bpy, seed: int) -> dict:
    _reset(bpy)

    rng = random.Random(seed + 12001)

    sun = bpy.data.lights.new("SUN_MAIN", type="SUN")
    sun.energy = 2.8 + rng.uniform(0.0, 1.0)
    sun.color = (1.0, 0.98, 0.95)
    obj = bpy.data.objects.new("LIGHT_SUN_MAIN", sun)
    obj.location = (50.0, -70.0, 60.0)
    bpy.context.scene.collection.objects.link(obj)

    hemi_rng = random.Random(seed + 12002)
    for i in range(2):
        light = bpy.data.lights.new(f"HEMI_FILL_{i:03d}", type="HEMI")
        light.energy = 0.4 + hemi_rng.uniform(0.0, 0.4)
        obj_light = bpy.data.objects.new(f"LIGHT_HEMI_FILL_{i:03d}", light)
        obj_light.location = (hemi_rng.uniform(-50, 50), hemi_rng.uniform(-50, 50), 30.0)
        bpy.context.scene.collection.objects.link(obj_light)

    point_rng = random.Random(seed + 12003)
    for i in range(4):
        point = bpy.data.lights.new(f"POINT_PORT_{i:03d}", type="POINT")
        point.energy = 18.0 + point_rng.uniform(0.0, 10.0)
        point.color = (1.0, 0.85, 0.7)
        obj_point = bpy.data.objects.new(f"LIGHT_POINT_PORT_{i:03d}", point)
        obj_point.location = (point_rng.uniform(10, 40), point_rng.uniform(-20, 40), 4.0 + point_rng.uniform(0.0, 3.0))
        bpy.context.scene.collection.objects.link(obj_point)

    beacon_mat = _create_material(bpy, "beacon_light", (1.0, 0.20, 0.05, 1.0))
    warning_mat = _create_material(bpy, "warning_light", (1.0, 0.75, 0.05, 1.0))
    smoke_mat = _create_material(bpy, "smoke_emitter", (0.85, 0.85, 0.85, 1.0))
    steam_mat = _create_material(bpy, "steam_emitter", (0.90, 0.90, 0.92, 1.0))
    flag_mat = _create_material(bpy, "flag_mesh", (0.55, 0.25, 0.20, 1.0))
    traffic_mat = _create_material(bpy, "traffic_signal", (0.25, 0.30, 0.35, 1.0))
    emissive_mat = _create_material(bpy, "building_emissive", (1.0, 0.90, 0.75, 1.0))

    for i in range(6):
        bx = 20.0 + i * 15.0
        by = 10.0
        _cylinder(bpy, f"BEACON_CRANE_{i + 1:03d}", 0.15, 0.4, (bx, by, 24.0), beacon_mat)
        _box(bpy, f"BEACON_LIGHT_{i + 1:03d}", 0.35, 0.35, 0.15, (bx, by, 24.2), beacon_mat)

    for i in range(8):
        wx = random.Random(seed + i * 37 + 5).uniform(-60.0, 60.0)
        wy = random.Random(seed + i * 37 + 5).uniform(-50.0, 50.0)
        _cylinder(bpy, f"WARNING_STACK_{i + 1:03d}", 0.12, 0.25, (wx, wy, 0.75), warning_mat)

    for i in range(5):
        sx = random.Random(seed + i * 53 + 7).uniform(-40.0, 40.0)
        sy = random.Random(seed + i * 53 + 7).uniform(-35.0, 35.0)
        _cylinder(bpy, f"TRAFFIC_LIGHT_{i + 1:03d}", 0.18, 2.2, (sx, sy, 2.1), traffic_mat)
        _box(bpy, f"TRAFFIC_HOUSE_{i + 1:03d}", 0.6, 0.6, 0.6, (sx, sy, 0.3), traffic_mat)

    _box(bpy, "FLAG_NORTH_001", 1.0, 0.05, 0.6, (15.0, 8.0, 14.0), flag_mat)
    _box(bpy, "FLAG_EAST_001", 1.0, 0.05, 0.6, (25.0, 18.0, 14.0), flag_mat)

    for i in range(20):
        ex = random.Random(seed + i * 73 + 9).uniform(-50.0, 50.0)
        ey = random.Random(seed + i * 73 + 9).uniform(-45.0, 45.0)
        ez = random.Random(seed + i * 73 + 9).uniform(5.0, 18.0)
        _box(bpy, f"BUILDING_WINDOW_EMISSIVE_{i + 1:03d}", 0.8, 0.8, 0.08, (ex, ey, ez), emissive_mat)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
