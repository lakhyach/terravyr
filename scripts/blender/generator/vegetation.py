"""Phase 3I — Comprehensive landscaping and environmental details."""

from __future__ import annotations

import random
import math

from scripts.blender.lib.primitives import _reset, _create_material, _box


def build_vegetation(bpy, seed: int, masterplan_override=None) -> dict:
    _reset(bpy)

    trunk = _create_material(bpy, "tree_trunk", (0.35, 0.22, 0.12, 1.0))
    leaf = _create_material(bpy, "tree_leaves", (0.10, 0.26, 0.10, 1.0))
    shrub_mat = _create_material(bpy, "shrub", (0.12, 0.22, 0.12, 1.0))
    grass_mat = _create_material(bpy, "grass_patch", (0.12, 0.20, 0.10, 1.0))
    rock_mat = _create_material(bpy, "rock", (0.35, 0.34, 0.32, 1.0))
    pond_mat = _create_material(bpy, "retention_pond", (0.08, 0.18, 0.30, 1.0))
    bioswale_mat = _create_material(bpy, "bioswale", (0.12, 0.20, 0.12, 1.0))
    wall_mat = _create_material(bpy, "retaining_wall", (0.35, 0.32, 0.28, 1.0))
    sign_mat = _create_material(bpy, "signage", (0.50, 0.48, 0.46, 1.0))
    light_mat = _create_material(bpy, "street_light", (0.28, 0.28, 0.30, 1.0))

    tree_zones = [(-40.0, -65.0), (-85.0, 10.0), (70.0, 50.0), (50.0, -70.0), (-20.0, 70.0)]

    for idx, (cx, cy) in enumerate(tree_zones):
        zrng = random.Random(seed + idx * 173 + 11)
        for i in range(30):
            tr = random.Random(seed + i * 41 + idx * 251 + 3)
            angle = tr.uniform(0.0, 2 * math.pi)
            dist = tr.uniform(2.0, 28.0)
            tx = cx + math.cos(angle) * dist
            ty = cy + math.sin(angle) * dist
            height = 2.0 + tr.uniform(0.0, 2.5)
            radius = 0.95 + tr.uniform(0.0, 0.8)
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.12, depth=height, location=(tx, ty, height / 2))
            obj = bpy.context.object
            obj.name = f"TREE_TRUNK_{idx + 1:03d}_{i + 1:03d}"
            obj.data.materials.append(trunk)
            bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=radius, radius2=0.55, depth=height * 0.9, location=(tx, ty, height + 0.6))
            obj2 = bpy.context.object
            obj2.name = f"TREE_CANOPY_{idx + 1:03d}_{i + 1:03d}"
            obj2.data.materials.append(leaf)

    filler_zones = [
        (-55.0, 55.0, 15.0, 12.0, "FOREST_BLOCK_001"),
        (-80.0, -55.0, 18.0, 10.0, "FOREST_BLOCK_002"),
        (65.0, -50.0, 12.0, 14.0, "FOREST_BLOCK_003"),
        (40.0, -55.0, 8.0, 18.0, "GRASS_PATCH_001"),
        (-50.0, -20.0, 12.0, 8.0, "SHRUBS_001"),
    ]

    for fx, fy, fw, fd, prefix in filler_zones:
        _box(bpy, f"{prefix}", fw, fd, 0.08, (fx, fy, 0.05), grass_mat)

    _box(bpy, "RETENTION_POND_001", 10.0, 8.0, 0.4, (55.0, -60.0, 0.20), pond_mat)
    _box(bpy, "BIOSWALE_001", 25.0, 4.0, 0.15, (0.0, 58.0, 0.10), bioswale_mat)
    _box(bpy, "RETAINING_WALL_SOUTH_001", 90.0, 0.6, 1.2, (0.0, -58.0, 0.60), wall_mat)

    rock_count = 18
    for r in range(rock_count):
        rr = random.Random(seed + r * 101 + 7)
        rx = rr.uniform(-85.0, 85.0)
        ry = rr.uniform(-85.0, 85.0)
        rz = rr.uniform(0.3, 0.9)
        rd = rr.uniform(0.6, 1.8)
        _box(bpy, f"ROCK_{r + 1:03d}", rd, rd, rz, (rx, ry, rz / 2), rock_mat)

    for s in range(15):
        sr = random.Random(seed + s * 151 + 3)
        sx = sr.uniform(-75.0, 75.0)
        sy = sr.uniform(-75.0, 75.0)
        _box(bpy, f"TREE_LINE_{s + 1:03d}", 0.25, 8.0 + sr.uniform(0.0, 6.0), 4.0 + sr.uniform(0.0, 3.0), (sx, sy, 2.0), trunk)
        _box(bpy, f"TREE_LINE_LEAVES_{s + 1:03d}", 1.2, 9.0 + sr.uniform(0.0, 6.0), 3.0, (sx, sy, 5.0), leaf)

    for pl in range(40):
        plr = random.Random(seed + pl * 109 + 19)
        plx = plr.uniform(-70.0, 70.0)
        ply = plr.uniform(-70.0, 70.0)
        _cylinder(bpy, f"STREET_LIGHT_{pl + 1:03d}", 0.12, 6.0 + plr.uniform(0.0, 3.0), (plx, ply, 3.0), light_mat)
        _box(bpy, f"STREET_LIGHT_ARM_{pl + 1:03d}", 1.8, 0.25, 0.15, (plx + 1.0, ply, 6.4 + plr.uniform(0.0, 3.0)), light_mat)

    for sg in range(12):
        sgr = random.Random(seed + sg * 123 + 7)
        sgx = sgr.uniform(-60.0, 60.0)
        sgy = sgr.uniform(-50.0, 50.0)
        _box(bpy, f"SIGNAGE_{sg + 1:03d}", 1.6, 0.6, 1.8, (sgx, sgy, 0.9), sign_mat)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
