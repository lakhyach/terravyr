"""Phase 3A — Refined terrain sculpting and landscape engineering."""

from __future__ import annotations

import random
import math

from scripts.blender.lib.primitives import _reset, _create_material


def _noise(rng: random.Random, x: float, z: float, scale: float = 1.0) -> float:
    return rng.uniform(-0.35, 0.35) * scale


def _ridge_profile(x: float, center: float, half_width: float, max_depth: float) -> float:
    d = abs(x - center)
    if d >= half_width:
        return 0.0
    t = d / max(half_width, 1e-6)
    return max_depth * (1.0 - t * t * (3.0 - 2.0 * t))


def _smooth_blend(a: float, b: float, t: float, width: float) -> float:
    clamped = max(0.0, min(1.0, (b - a) / max(width, 1e-6)))
    return clamped * clamped * (3.0 - 2.0 * clamped)


def build_terrain(bpy, seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict:
    rng = random.Random(seed)
    _reset(bpy)

    terrain_mat = _create_material(bpy, "terrain_ground", (0.18, 0.20, 0.16, 1.0))
    riverbed_mat = _create_material(bpy, "terrain_riverbed", (0.20, 0.17, 0.15, 1.0))
    water_mat = _create_material(bpy, "terrain_water", (0.08, 0.22, 0.35, 1.0))
    shore_mat = _create_material(bpy, "terrain_shore", (0.22, 0.24, 0.20, 1.0))
    wetland_mat = _create_material(bpy, "terrain_wetland", (0.12, 0.22, 0.12, 1.0))
    lakebed_mat = _create_material(bpy, "terrain_lakebed", (0.12, 0.18, 0.16, 1.0))
    embankment_mat = _create_material(bpy, "terrain_embankment", (0.28, 0.26, 0.22, 1.0))
    retaining_mat = _create_material(bpy, "terrain_retaining_wall", (0.35, 0.32, 0.28, 1.0))

    width, depth = world_size
    segments = 180
    row_len = segments + 1
    verts: list[tuple[float, float, float]] = []
    polys: list[tuple[int, int, int, int]] = []

    river_center_x = -22.0
    river_half_width = 10.0
    port_center = (12.0, 18.0)
    lake_centers = [(40.0, -30.0), (42.0, -25.0)]

    valley_base_y = -1.6
    river_cut = 3.2
    shore_raise = 0.6

    for iz in range(row_len):
        z = -depth / 2 + (iz / segments) * depth
        for ix in range(row_len):
            x = -width / 2 + (ix / segments) * width

            ixf = ix / segments
            izf = iz / segments

            river_gauss = math.exp(-((x - river_center_x) ** 2) / (2 * (river_half_width ** 2)))
            river_influence = river_gauss

            river_bank_linear = _smooth_blend(river_half_width * 0.5, river_half_width * 1.35, abs(x - river_center_x), river_half_width * 0.9)

            hill_left_center = -72.0
            hill_left_gauss = math.exp(-((x - hill_left_center) ** 2) / (2 * 38.0 ** 2)) * 11.0

            hill_right_center = 62.0
            hill_right_gauss = math.exp(-((x - hill_right_center) ** 2) / (2 * 42.0 ** 2)) * 8.5

            valley_bias = river_influence * river_cut + river_bank_linear * 0.6

            base = valley_base_y + hill_left_gauss + hill_right_gauss - valley_bias

            base += math.sin(ixf * 6.3 + izf * 5.1) * 0.12
            base += math.cos(ixf * 3.7 - izf * 4.4) * 0.10
            base += math.sin((ixf + izf) * 9.3) * 0.06

            micro = _noise(rng, x, z, 0.25)
            base += micro

            embankment_likely = (
                (river_influence > 0.05)
                or (20.0 < z < 60.0 and 25.0 < x < 70.0)
                or (z < -50.0 and x < -60.0)
            )
            if embankment_likely and base < 0.4:
                base += 0.15

            y = base

            dist_x = abs(x - river_center_x)
            if 0.6 < dist_x < 6.5:
                blend = _smooth_blend(0.6, 6.5, dist_x, 1.4)
                y += 1.2 * blend
            elif dist_x <= 0.6:
                y -= 0.05

            lake_dist = min(
                math.hypot(x - lake_centers[0][0], z - lake_centers[0][1]),
                math.hypot(x - lake_centers[1][0], z - lake_centers[1][1]),
            )
            if lake_dist < 14.0:
                lb = 1.15 * (1.0 - (lake_dist / 14.0) ** 2)
                if lb > 0.0:
                    y = y + lb if y > -0.25 else y

            verts.append((x, y, z))

    for iz in range(segments):
        for ix in range(segments):
            a = iz * row_len + ix
            b = a + 1
            c = (iz + 1) * row_len + ix + 1
            d = (iz + 1) * row_len + ix
            polys.append((a, b, c, d))

    mesh = bpy.data.meshes.new("TERRAIN_GROUND_001")
    mesh.from_pydata(verts, [], polys)
    mesh.update()

    terrain_obj = bpy.data.objects.new("TERRAIN_GROUND_001", mesh)
    terrain_obj.data.materials.append(terrain_mat)
    bpy.context.scene.collection.objects.link(terrain_obj)

    def _box(name: str, width: float, depth: float, height: float, loc: tuple[float, float, float], material):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        obj = bpy.context.object
        obj.name = name
        obj.dimensions = (width, depth, max(height, 0.05))
        obj.data.materials.append(material)
        return obj

    hw = 12.0
    _box("TERRAIN_RIVERBED_001", hw * 2.2, 168.0, 0.08, (river_center_x, 0.0, -0.65), riverbed_mat)
    _box("TERRAIN_RIVER_002", hw * 1.85, 160.0, 0.08, (river_center_x, 0.0, -0.10), shore_mat)

    hw_water = hw - 1.4
    _box("TERRAIN_WATER_001", hw_water * 2, 155.0, 0.08, (river_center_x, 0.0, -1.95), water_mat)

    for i, lake_center in enumerate(lake_centers, 1):
        _box(f"TERRAIN_LAKEBED_{i:03d}", 26.0, 20.0, 0.08, (lake_center[0], lake_center[1], -0.65), lakebed_mat)
        _box(f"TERRAIN_LAKE_{i:03d}", 24.0, 18.0, 0.08, (lake_center[0], lake_center[1], -1.45), water_mat)

    _box("TERRAIN_PORT_EDGE_001", 60.0, 30.0, 0.08, (port_center[0], port_center[1], -0.10), shore_mat)
    _box("TERRAIN_WETLAND_001", 32.0, 24.0, 0.08, (-74.0, -52.0, 0.05), wetland_mat)
    _box("TERRAIN_WETLAND_002", 36.0, 20.0, 0.08, (-76.0, -56.0, 0.05), wetland_mat)
    _box("TERRAIN_EMBANKMENT_NORTH_001", 90.0, 4.0, 1.2, (0.0, 55.0, 0.25), embankment_mat)
    _box("TERRAIN_EMBANKMENT_SOUTH_001", 90.0, 4.0, 1.2, (0.0, -55.0, 0.25), embankment_mat)
    _box("TERRAIN_RETAINING_WALL_WEST_001", 4.0, 100.0, 2.8, (-90.0, 0.0, -0.2), retaining_mat)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }


def build_terrain_debug(bpy, seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict:
    rng = random.Random(seed)
    _reset(bpy)

    wire_mat = _create_material(bpy, "debug_wire_terrain", (0.35, 0.35, 0.35, 1.0))
    width, depth = world_size
    segments = 60
    verts: list[tuple[float, float, float]] = []
    polys: list[tuple[int, int, int, int]] = []
    row_len = segments + 1
    for iz in range(row_len):
        z = -depth / 2 + (iz / segments) * depth
        for ix in range(row_len):
            x = -width / 2 + (ix / segments) * width
            verts.append((x, rng.uniform(-5.0, 10.0), z))
    for iz in range(segments):
        for ix in range(segments):
            a = iz * row_len + ix
            b = a + 1
            c = (iz + 1) * row_len + ix + 1
            d = (iz + 1) * row_len + ix
            polys.append((a, b, c, d))

    mesh = bpy.data.meshes.new("DEBUG_TERRAIN_WIRE")
    mesh.from_pydata(verts, [], polys)
    mesh.update()
    obj = bpy.data.objects.new("DEBUG_TERRAIN_WIRE", mesh)
    obj.data.materials.append(wire_mat)
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="SELECT")
    for ob in bpy.context.selected_objects:
        if ob.type == "MESH":
            ob.display_type = "WIRE"
    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
