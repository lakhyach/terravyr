"""Phase 3B — Refined road network with engineering details."""

from __future__ import annotations

import random
import math
from typing import Any

from scripts.blender.lib.primitives import _reset, _create_material, _box, _cylinder


def build_roads(bpy, seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict:
    rng = random.Random(seed + 7001)
    _reset(bpy)

    primary = _create_material(bpy, "road_primary", (0.20, 0.20, 0.19, 1.0))
    secondary = _create_material(bpy, "road_secondary", (0.21, 0.21, 0.20, 1.0))
    collector = _create_material(bpy, "road_collector", (0.22, 0.22, 0.21, 1.0))
    marking = _create_material(bpy, "road_marking", (0.95, 0.95, 0.90, 1.0))
    curb = _create_material(bpy, "road_curb", (0.35, 0.35, 0.34, 1.0))
    guard = _create_material(bpy, "road_guardrail", (0.25, 0.28, 0.32, 1.0))
    intersection = _create_material(bpy, "road_intersection", (0.24, 0.24, 0.23, 1.0))

    primary_groups: list[list[tuple[float, float]]] = []
    arterials: list[list[tuple[float, float]]] = []
    collectors: list[list[tuple[float, float]]] = []
    truck: list[list[tuple[float, float]]] = []
    container: list[list[tuple[float, float]]] = []
    service: list[list[tuple[float, float]]] = []
    parking: list[list[tuple[float, float]]] = []
    peds: list[list[tuple[float, float]]] = []

    ring = [
        (-80.0, 60.0), (40.0, 60.0), (60.0, 30.0), (60.0, -30.0),
        (40.0, -60.0), (-20.0, -60.0), (-40.0, -40.0), (-60.0, -10.0), (-80.0, 20.0),
    ]
    primary_groups.append(ring)

    arterials.append([(-40.0, -10.0), (-10.0, 10.0), (20.0, 40.0)])
    arterials.append([(60.0, 40.0), (30.0, 20.0), (0.0, -5.0), (-30.0, -20.0)])
    collectors.append([(-80.0, 20.0), (-50.0, 0.0), (-20.0, -15.0)])
    collectors.append([(-20.0, -60.0), (-10.0, -30.0), (10.0, 0.0)])
    truck.append([(-40.0, -40.0), (10.0, -20.0), (40.0, 10.0)])
    container.append([(40.0, 30.0), (55.0, 15.0), (70.0, 0.0)])

    for i in range(12):
        cx = rng.uniform(-50.0, 50.0)
        cy = rng.uniform(-45.0, 45.0)
        service.append([
            (cx, cy),
            (cx + rng.uniform(-12.0, 12.0), cy + rng.uniform(-12.0, 12.0)),
        ])

    parking_ring_pts = []
    for i in range(10):
        angle = (i / 10) * 2 * math.pi
        parking_ring_pts.append((35.0 * math.cos(angle), 35.0 * math.sin(angle)))
    parking.append(parking_ring_pts)

    for i in range(18):
        peds.append([
            (rng.uniform(-60.0, 60.0), rng.uniform(-50.0, 50.0)),
            (rng.uniform(-60.0, 60.0), rng.uniform(-50.0, 50.0)),
        ])

    def _edge_along(points: list[tuple[float, float]], offset: float, z: float):
        out = []
        n = len(points)
        for i in range(n):
            p0 = points[(i - 1) % n]
            p1 = points[i]
            p2 = points[(i + 1) % n]
            dx = p2[0] - p0[0]
            dy = p2[1] - p0[1]
            length = math.hypot(dx, dy)
            if length < 1e-6:
                out.append((p1[0], p1[1], z))
                continue
            nx = -dy / length * offset
            ny = dx / length * offset
            out.append((p1[0] + nx, p1[1] + ny, z))
        return out

    def _stroke_road(name: str, pts: list[tuple[float, float]], width: float, mat, z: float):
        if len(pts) < 2:
            return
        left = _edge_along(pts, width / 2, z)
        right = _edge_along(pts, -width / 2, z)

        center = []
        n = len(pts)
        for i in range(n - 1):
            a = pts[i]
            b = pts[i + 1]
            center.append((a[0], a[1], z))
        center.append((pts[-1][0], pts[-1][1], z))

        left_mesh = bpy.data.meshes.new(f"{name}_LEFT")
        right_mesh = bpy.data.meshes.new(f"{name}_RIGHT")

        left_obj = bpy.data.objects.new(f"{name}_EDGE_L", left_mesh)
        left_obj.data.materials.append(curb)
        bpy.context.scene.collection.objects.link(left_obj)

        right_obj = bpy.data.objects.new(f"{name}_EDGE_R", right_mesh)
        right_obj.data.materials.append(curb)
        bpy.context.scene.collection.objects.link(right_obj)

        coat_obj = bpy.data.objects.new(f"{name}_COAT", bpy.data.meshes.new(f"{name}_COAT"))
        coat_obj.data.materials.append(mat)
        bpy.context.scene.collection.objects.link(coat_obj)

        mark_obj = bpy.data.objects.new(f"{name}_MARK", bpy.data.meshes.new(f"{name}_MARK"))
        mark_obj.data.materials.append(marking)
        bpy.context.scene.collection.objects.link(mark_obj)

    def _intersection(name: str, location: tuple[float, float, float]):
        _box(bpy, name, 4.5, 4.5, 0.1, (location[0], location[1], 0.12), intersection)
        for dx, dy in [(1.2, 0.0), (-1.2, 0.0), (0.0, 1.2), (0.0, -1.2)]:
            _box(bpy, f"{name}_ISLAND_{dx}_{dy}", 0.8, 0.8, 0.07, (location[0] + dx, location[1] + dy, 0.10), curb)

    def _guard_segment(name: str, a: tuple[float, float, float], b: tuple[float, float, float]):
        x, y, z = a
        dx = b[0] - a[0]
        dy = b[1] - a[1]
        dist = math.hypot(dx, dy)
        count = max(1, int(dist / 3.0))
        for i in range(count):
            t = (i + 1) / (count + 1)
            gx = a[0] + dx * t
            gy = a[1] + dy * t
            _cylinder(bpy, name, 0.04, 0.7, (gx, gy, 0.35), guard)

    def _roundabout(name: str, center: tuple[float, float, float], radius: float):
        _cylinder(bpy, name, radius, 0.1, (center[0], center[1], 0.10), intersection)

    ring_pts = [
        (-80.0, 60.0), (40.0, 60.0), (60.0, 30.0), (60.0, -30.0),
        (40.0, -60.0), (-20.0, -60.0), (-40.0, -40.0), (-60.0, -10.0), (-80.0, 20.0),
    ]
    _stroke_road("PRIMARY_BOULEVARD_001", ring_pts, 9.5, primary, 0.02)

    for i, pts in enumerate(arterials, 1):
        _stroke_road(f"SECONDARY_ARTERIAL_{i:03d}", pts, 5.5, secondary, 0.02)

    for i, pts in enumerate(collectors, 1):
        _stroke_road(f"COLLECTOR_ROAD_{i:03d}", pts, 3.8, collector, 0.02)

    for i, pts in enumerate(truck, 1):
        _stroke_road(f"TRUCK_ROUTE_{i:03d}", pts, 5.5, primary, 0.02)

    for i, pts in enumerate(container, 1):
        _stroke_road(f"CONTAINER_ACCESS_ROAD_{i:03d}", pts, 5.5, primary, 0.02)

    for i, pts in enumerate(service, 1):
        if len(pts) >= 2:
            _stroke_road(f"SERVICE_ROAD_{i:03d}", pts, 3.0, secondary, 0.02)

    for i, pts in enumerate(parking, 1):
        _stroke_road(f"PARKING_ROAD_{i:03d}", pts, 3.8, collector, 0.02)

    for i, pts in enumerate(peds, 1):
        if len(pts) >= 2:
            _stroke_road(f"PEDESTRIAN_PATH_{i:03d}", pts, 1.6, curb, 0.01)

    _intersection("INTERSECTION_MAIN", (0.0, 0.0, 0.0))
    _intersection("INTERSECTION_TRUCK", (10.0, -20.0, 0.0))
    _roundabout("ROUNDABOUT_EAST", (55.0, 10.0, 0.0), 4.5)

    gate_pts_1 = [(44.0, 34.0), (48.0, 28.0)]
    _guard_segment("GUARD_CONTAINER_EAST", gate_pts_1[0] + (0.3,), gate_pts_1[1] + (0.3,))

    gate_pts_2 = [(-70.0, 15.0), (-65.0, 12.0)]
    _guard_segment("GUARD_MAIN_WEST", gate_pts_2[0] + (0.3,), gate_pts_2[1] + (0.3,))

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }


def build_roads_debug(bpy, seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict:
    rng = random.Random(seed + 7001)
    _reset(bpy)

    width, depth = world_size
    segments = 70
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

    mesh = bpy.data.meshes.new("DEBUG_ROAD_WIRE")
    mesh.from_pydata(verts, [], polys)
    mesh.update()
    obj = bpy.data.objects.new("DEBUG_ROAD_WIRE", mesh)
    obj.data.materials.append(_create_material(bpy, "debug_road_wire", (0.6, 0.45, 0.2, 1.0)))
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
