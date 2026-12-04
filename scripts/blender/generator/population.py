"""Phase 3J — Population and mobility with metadata."""

from __future__ import annotations

import random
import math
from typing import Any

from scripts.blender.lib.primitives import _reset, _create_material, _box


def _role_color(role: str) -> tuple[float, float, float, float]:
    return {
        "worker": (0.35, 0.35, 0.38, 1.0),
        "engineer": (0.42, 0.40, 0.38, 1.0),
        "visitor": (0.55, 0.45, 0.40, 1.0),
        "security": (0.30, 0.32, 0.35, 1.0),
        "forklift_operator": (0.45, 0.35, 0.20, 1.0),
        "truck_driver": (0.50, 0.40, 0.30, 1.0),
        "inspector": (0.42, 0.44, 0.40, 1.0),
        "office_staff": (0.48, 0.46, 0.44, 1.0),
        "maintenance": (0.38, 0.36, 0.34, 1.0),
    }.get(role, (0.40, 0.40, 0.40, 1.0))


def build_population(bpy, seed: int, masterplan_override=None) -> dict:
    _reset(bpy)

    from scripts.blender.generator.districts import build_masterplan
    masterplan = masterplan_override or build_masterplan(seed)

    zones = {
        "worker": ["manufacturing", "warehousing", "container_terminal", "port", "employee_facilities"],
        "engineer": ["manufacturing", "research", "inspection"],
        "visitor": ["visitor_center", "administration"],
        "security": ["administration", "container_terminal", "port"],
        "forklift_operator": ["warehousing", "manufacturing"],
        "truck_driver": ["truck_staging", "warehousing"],
        "inspector": ["inspection", "compliance", "port"],
        "office_staff": ["administration", "research"],
        "maintenance": ["maintenance_yard", "utilities", "manufacturing"],
    }

    vehicle_zones = {
        "truck_driver": ["truck_staging", "warehousing", "manufacturing", "port"],
        "forklift_operator": ["warehousing", "manufacturing"],
        "security": ["administration", "container_terminal"],
    }

    global_counter = 0
    object_metadata = {}

    for role, role_zones in zones.items():
        material = _create_material(bpy, f"role_{role}", _role_color(role))
        for zone in role_zones:
            district = masterplan.get(zone)
            if not district:
                continue
            count = max(2, min(24, int(district.capacity / 65)))
            for i in range(count):
                r = random.Random(seed + global_counter * 17 + hash(role) % 997 + hash(zone) % 131)
                angle = r.uniform(0.0, 2 * math.pi)
                dist = r.uniform(0.0, district.radius * 0.65)
                wx = district.centerX + math.cos(angle) * dist
                wy = district.centerY + math.sin(angle) * dist

                bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.25, location=(wx, wy, 0.4))
                obj = bpy.context.object
                obj.name = f"WORKER_{role.upper()}_{global_counter + 1:04d}"
                obj.data.materials.append(material)
                object_metadata[obj.name] = {
                    "role": role,
                    "district": zone,
                    "destination": zone,
                    "animation": "idle",
                    "workingHours": "08:00-18:00",
                    "state": "idle",
                    "id": global_counter + 1,
                }
                global_counter += 1

    vehicle_material = _create_material(bpy, "vehicle_primary", (0.45, 0.42, 0.40, 1.0))
    vehicle_counter = 0
    for role, r_zones in vehicle_zones.items():
        for zone in r_zones:
            district = masterplan.get(zone)
            if not district:
                continue
            count = max(1, min(10, int(district.capacity / 120)))
            for i in range(count):
                v = random.Random(seed + vehicle_counter * 23 + hash(zone) % 587 + 9)
                vx = district.centerX + v.uniform(-district.radius * 0.55, district.radius * 0.55)
                vy = district.centerY + v.uniform(-district.radius * 0.55, district.radius * 0.55)
                _box(bpy, f"VEHICLE_{role.upper()}_{vehicle_counter + 1:04d}", 1.9, 0.9, 0.75, (vx, vy, 0.5), vehicle_material)
                object_metadata[f"VEHICLE_{role.upper()}_{vehicle_counter + 1:04d}"] = {
                    "role": role,
                    "district": zone,
                    "route": f"{zone}_loop",
                    "destination": zone,
                    "speed": "low",
                    "lane": 1,
                    "id": vehicle_counter + 1,
                }
                vehicle_counter += 1

    ship_mat = _create_material(bpy, "ship_hull", (0.55, 0.35, 0.30, 1.0))
    for zone in ["port", "container_terminal"]:
        district = masterplan.get(zone)
        if not district:
            continue
        count = 1 if zone == "port" else 0
        for i in range(count):
            sx = district.centerX + random.Random(seed + 555).uniform(-20.0, 20.0)
            sy = district.centerY + random.Random(seed + 556).uniform(-15.0, 15.0)
            _box(bpy, f"SHIP_{zone.upper()}_{i + 1:03d}", 18.0, 6.0, 4.0, (sx, sy, 0.40), ship_mat)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
