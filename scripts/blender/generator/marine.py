"""Phase 3D — Container terminal logistics hub."""

from __future__ import annotations

import random
import math

from scripts.blender.lib.primitives import _reset, _create_material, _box, _cylinder


def _container_stack(bpy, origin: tuple[float, float], z: float, count: int, materials: list, prefix: str):
    cols, rows = 3, 4
    cx, cy = origin
    for i in range(min(count, cols * rows)):
        col = i % cols
        row = i // cols
        bx = cx + (col - 1) * 2.9
        by = cy + (row - 1) * 3.3
        bz = z
        mat = materials[i % len(materials)]
        _box(bpy, f"{prefix}_CONTAINER_{i + 1:03d}", 2.4, 2.6, 2.6, (bx, by, bz), mat)


def build_marine(bpy, seed: int, masterplan_override=None) -> dict:
    rng = random.Random(seed + 6001)
    _reset(bpy)

    crane_mat = _create_material(bpy, "crane_primary", (0.28, 0.38, 0.50, 1.0))
    container_blue = _create_material(bpy, "container_blue", (0.15, 0.25, 0.65, 1.0))
    container_red = _create_material(bpy, "container_red", (0.55, 0.18, 0.18, 1.0))
    container_yellow = _create_material(bpy, "container_yellow", (0.75, 0.60, 0.15, 1.0))
    containers = [container_blue, container_red, container_yellow]

    customs_mat = _create_material(bpy, "customs_building", (0.42, 0.42, 0.42, 1.0))
    gate_mat = _create_material(bpy, "gate_complex", (0.38, 0.38, 0.36, 1.0))
    weighbridge_mat = _create_material(bpy, "weighbridge", (0.35, 0.35, 0.32, 1.0))
    maintenance_mat = _create_material(bpy, "terminal_maintenance", (0.32, 0.32, 0.34, 1.0))
    admin_mat = _create_material(bpy, "terminal_admin", (0.45, 0.45, 0.44, 1.0))
    light_mat = _create_material(bpy, "lighting_tower", (0.30, 0.30, 0.32, 1.0))

    container_term = (18.0, 15.0)
    port_term = (22.0, 38.0)

    _container_stack(bpy, (container_term[0] - 20.0, container_term[1] - 25.0), 1.3, 18, containers, "STACK_A")
    _container_stack(bpy, (container_term[0] + 5.0, container_term[1] - 25.0), 1.3, 18, containers, "STACK_B")
    _container_stack(bpy, (container_term[0] - 20.0, container_term[1] + 15.0), 1.3, 18, containers, "STACK_C")
    _container_stack(bpy, (container_term[0] + 5.0, container_term[1] + 15.0), 1.3, 18, containers, "STACK_D")

    _box(bpy, "CUSTOMS_BUILDING_001", 12.0, 6.0, 3.5, (container_term[0] - 30.0, container_term[1], 0.0), customs_mat)
    _box(bpy, "INSPECTION_BAY_001", 8.0, 5.0, 3.0, (container_term[0] - 40.0, container_term[1] + 4.0, 0.0), customs_mat)
    _box(bpy, "GATE_COMPLEX_001", 16.0, 3.5, 2.8, (container_term[0] - 10.0, container_term[1] - 35.0, 0.15), gate_mat)
    _box(bpy, "WEIGHBRIDGE_001", 4.0, 8.0, 0.4, (container_term[0] - 8.0, container_term[1] - 42.0, 0.10), weighbridge_mat)
    _box(bpy, "TRUCK_QUEUE_AREA_001", 25.0, 10.0, 0.08, (container_term[0] - 6.0, container_term[1] - 32.0, 0.10), gate_mat)
    _box(bpy, "TRAILER_PARKING_001", 35.0, 20.0, 0.08, (container_term[0] - 25.0, container_term[1] - 48.0, 0.10), _create_material(bpy, "trailer_parking", (0.22, 0.22, 0.21, 1.0)))
    _box(bpy, "MAINTENANCE_BUILDING_001", 8.0, 5.0, 3.0, (container_term[0] + 28.0, container_term[1] - 15.0, 0.0), maintenance_mat)
    _box(bpy, "TERMINAL_ADMIN_001", 8.0, 5.0, 3.5, (container_term[0] + 28.0, container_term[1] + 8.0, 0.0), admin_mat)

    for i in range(8):
        angle = (i / 8) * 2 * math.pi
        lx = container_term[0] + math.cos(angle) * 28.0
        ly = container_term[1] + math.sin(angle) * 28.0
        _cylinder(bpy, f"LIGHTING_TOWER_{i + 1:03d}", 0.3, 12.0, (lx, ly, 6.0), light_mat)
        _box(bpy, f"LIGHTING_LAMP_{i + 1:03d}", 0.8, 0.8, 0.15, (lx + math.cos(angle) * 1.2, ly + math.sin(angle) * 1.2, 12.2), light_mat)

    for c in range(4):
        bx = container_term[0] + rng.uniform(-22.0, 22.0)
        by = container_term[1] + rng.uniform(-18.0, 18.0)
        _box(bpy, f"CONTAINER_CRANE_{c + 1:03d}", 6.0, 2.2, 1.2, (bx, by, 10.0), crane_mat)
        _cylinder(bpy, f"CRANE_LEG_{c + 1:03d}", 0.45, 22.0, (bx + 4.5, by, 11.0), crane_mat)
        _cylinder(bpy, f"CRANE_LEG_{c + 1:03d}_R", 0.45, 22.0, (bx - 4.5, by, 11.0), crane_mat)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
