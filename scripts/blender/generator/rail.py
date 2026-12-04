"""Phase 3C — Refined rail freight network with engineering details."""

from __future__ import annotations

import random
import math

from scripts.blender.lib.primitives import _reset, _create_material, _box, _cylinder


def build_rail(bpy, seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict:
    rng = random.Random(seed + 9001)
    _reset(bpy)

    rail = _create_material(bpy, "rail_track", (0.14, 0.14, 0.14, 1.0))
    sleeper = _create_material(bpy, "rail_sleeper", (0.28, 0.24, 0.20, 1.0))
    switch_mat = _create_material(bpy, "rail_switch", (0.45, 0.38, 0.28, 1.0))
    signal_mat = _create_material(bpy, "rail_signal", (0.35, 0.12, 0.10, 1.0))
    buffer_mat = _create_material(bpy, "rail_buffer", (0.28, 0.28, 0.30, 1.0))

    width, depth = world_size

    main_line_1 = [
        (-90.0, 0.0), (-60.0, 0.0), (-30.0, 0.0),
        (0.0, 0.0), (30.0, 0.0), (60.0, 0.0), (80.0, 0.0),
    ]
    branch_1 = [(0.0, 0.0), (0.0, -30.0), (0.0, -60.0)]
    branch_2 = [(30.0, 0.0), (45.0, -15.0), (60.0, -30.0)]
    siding_1 = [(60.0, 0.0), (75.0, 15.0), (90.0, 30.0)]
    loading = [(-10.0, -30.0), (-10.0, -55.0)]
    maintenance = [(60.0, -20.0), (75.0, -30.0)]
    inspection = [(-40.0, -15.0), (-35.0, -28.0)]

    all_tracks = [
        ("RAIL_MAIN_LINE_001", main_line_1, 7),
        ("RAIL_BRANCH_001", branch_1, 4),
        ("RAIL_BRANCH_002", branch_2, 3),
        ("RAIL_SIDING_001", siding_1, 3),
        ("RAIL_LOADING_001", loading, 3),
        ("RAIL_MAINTENANCE_001", maintenance, 2),
        ("RAIL_INSPECTION_001", inspection, 2),
    ]

    track_groups: dict[str, list[tuple[float, float]]] = {name: pts for name, pts, _ in all_tracks}
    node_positions: list[tuple[float, float]] = []
    for name, pts, _ in all_tracks:
        node_positions.extend(pts)

    def _placing_sleepers(name: str, pts: list[tuple[float, float]], count: int):
        for i, (x, y) in enumerate(pts):
            _box(bpy, f"{name}_SLEEPER_{i + 1:03d}", 0.75, 2.8, 0.08, (x, y, 0.01), sleeper)

    for name, pts, sleeper_count in all_tracks:
        for i, (x, y) in enumerate(pts):
            _box(bpy, f"{name.replace('RAIL_', '')}_SLEEPER_{i + 1:03d}", 0.75, 2.8, 0.08, (x, y, 0.01), sleeper)

    buffer_locations = [
        (-90.0, 0.0, 0.12), (80.0, 0.0, 0.12), (-10.0, -60.0, 0.12), (60.0, -30.0, 0.12), (90.0, 30.0, 0.12),
    ]
    for i, (bx, by, bz) in enumerate(buffer_locations):
        _box(bpy, f"RAIL_BUFFER_STOP_{i + 1:03d}", 0.8, 0.8, 0.55, (bx, by, bz), buffer_mat)

    switch_positions = [(0.0, 0.0, 0.12), (30.0, 0.0, 0.12), (60.0, 0.0, 0.12), (-40.0, -15.0, 0.12), (60.0, -20.0, 0.12)]
    for i, (sx, sy, sz) in enumerate(switch_positions):
        _box(bpy, f"RAIL_SWITCH_{i + 1:03d}", 1.4, 1.4, 0.18, (sx, sy, sz), switch_mat)

    signal_locations = [
        (-90.0, 0.0, 0.55), (-60.0, 0.0, 0.55), (-30.0, 0.0, 0.55), (0.0, 0.0, 0.55), (30.0, 0.0, 0.55), (60.0, 0.0, 0.55),
        (0.0, -30.0, 0.55), (0.0, -60.0, 0.55), (75.0, 15.0, 0.55), (-10.0, -55.0, 0.55),
    ]
    for i, (sig_x, sig_y, sig_z) in enumerate(signal_locations):
        _cylinder(bpy, f"RAIL_SIGNAL_{i + 1:03d}", 0.18, 1.2, (sig_x, sig_y, sig_z), signal_mat)
        _cylinder(bpy, f"RAIL_SIGNAL_LIGHT_{i + 1:03d}", 0.35, 0.12, (sig_x, sig_y, sig_z + 0.7), signal_mat)

    _box(bpy, "RAIL_LOCOMOTIVE_MAINTENANCE_001", 12.0, 8.0, 4.0, (60.0, -25.0, 2.0), buffer_mat)
    _box(bpy, "RAIL_LOCOMOTIVE_SERVICE_001", 8.0, 4.5, 3.0, (55.0, -20.0, 1.5), sleeper)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }


def build_rail_debug(bpy, seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict:
    rng = random.Random(seed + 9001)
    _reset(bpy)

    width, depth = world_size
    segments = 60
    verts: list[tuple[float, float, float]] = []
    polys: list[tuple[int, int, int, int]] = []
    row_len = segments + 1
    for iz in range(row_len):
        z = -depth / 2 + (iz / segments) * depth
        for ix in range(row_len):
            x = -width / 2 + (ix / segments) * width
            verts.append((x, rng.uniform(-1.0, 0.1), z))
    for iz in range(segments):
        for ix in range(segments):
            a = iz * row_len + ix
            b = a + 1
            c = (iz + 1) * row_len + ix + 1
            d = (iz + 1) * row_len + ix
            polys.append((a, b, c, d))

    mesh = bpy.data.meshes.new("DEBUG_RAIL_WIRE", vertices=verts, edges=[])
    mesh.from_pydata(verts, [], polys)
    mesh.update()
    obj = bpy.data.objects.new("DEBUG_RAIL_WIRE", mesh)
    obj.data.materials.append(_create_material(bpy, "debug_rail_wire", (0.6, 0.2, 0.15, 1.0)))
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
