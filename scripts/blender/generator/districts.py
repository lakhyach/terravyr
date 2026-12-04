"""Phase 2C — Deterministic master plan solver.

Generate procedural district polygons without assets.
"""

from __future__ import annotations

import random
import math
from dataclasses import dataclass, field, asdict
from typing import Any


@dataclass(frozen=True)
class District:
    id: str
    zone: str
    centerX: float
    centerY: float
    radius: float
    area: float
    capacity: int
    road_access: bool
    rail_access: bool
    water_access: bool
    dependencies: list[str] = field(default_factory=list)
    expansion_directions: list[str] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        return data


def _get_district_rule(zone: str) -> dict[str, Any]:
    rules: dict[str, dict[str, Any]] = {
        "manufacturing": {
            "radius": 28.0,
            "capacity": 1200,
            "road_access": True,
            "rail_access": True,
            "water_access": False,
            "dependencies": ["utilities", "rail"],
            "expansion_directions": ["east", "north"],
        },
        "warehousing": {
            "radius": 22.0,
            "capacity": 800,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": ["roads"],
            "expansion_directions": ["south", "east"],
        },
        "container_terminal": {
            "radius": 35.0,
            "capacity": 400,
            "road_access": True,
            "rail_access": True,
            "water_access": True,
            "dependencies": ["port", "rail"],
            "expansion_directions": ["east"],
        },
        "port": {
            "radius": 40.0,
            "capacity": 200,
            "road_access": True,
            "rail_access": True,
            "water_access": True,
            "dependencies": ["container_terminal"],
            "expansion_directions": ["south"],
        },
        "utilities": {
            "radius": 18.0,
            "capacity": 100,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": [],
            "expansion_directions": ["west"],
        },
        "water_treatment": {
            "radius": 20.0,
            "capacity": 150,
            "road_access": True,
            "rail_access": False,
            "water_access": True,
            "dependencies": ["utilities"],
            "expansion_directions": ["south"],
        },
        "administration": {
            "radius": 16.0,
            "capacity": 300,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": [],
            "expansion_directions": ["north", "east"],
        },
        "inspection": {
            "radius": 14.0,
            "capacity": 120,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": ["administration"],
            "expansion_directions": ["north"],
        },
        "compliance": {
            "radius": 12.0,
            "capacity": 100,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": ["administration"],
            "expansion_directions": ["east"],
        },
        "research": {
            "radius": 18.0,
            "capacity": 250,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": ["administration"],
            "expansion_directions": ["north", "west"],
        },
        "parking": {
            "radius": 24.0,
            "capacity": 600,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": ["administration"],
            "expansion_directions": ["south", "west"],
        },
        "employee_facilities": {
            "radius": 16.0,
            "capacity": 500,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": ["parking"],
            "expansion_directions": ["west", "north"],
        },
        "visitor_center": {
            "radius": 14.0,
            "capacity": 150,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": ["administration"],
            "expansion_directions": ["north"],
        },
        "truck_staging": {
            "radius": 26.0,
            "capacity": 300,
            "road_access": True,
            "rail_access": False,
            "water_access": False,
            "dependencies": ["warehousing", "roads"],
            "expansion_directions": ["south", "west"],
        },
        "maintenance_yard": {
            "radius": 22.0,
            "capacity": 200,
            "road_access": True,
            "rail_access": True,
            "water_access": False,
            "dependencies": ["utilities", "truck_staging"],
            "expansion_directions": ["west", "south"],
        },
        "forest": {
            "radius": 30.0,
            "capacity": 0,
            "road_access": False,
            "rail_access": False,
            "water_access": False,
            "dependencies": [],
            "expansion_directions": ["west"],
        },
        "green_buffer": {
            "radius": 25.0,
            "capacity": 0,
            "road_access": False,
            "rail_access": False,
            "water_access": False,
            "dependencies": [],
            "expansion_directions": ["south"],
        },
        "river_corridor": {
            "radius": 28.0,
            "capacity": 0,
            "road_access": False,
            "rail_access": False,
            "water_access": True,
            "dependencies": [],
            "expansion_directions": ["west"],
        },
    }
    return rules.get(zone, {
        "radius": 20.0,
        "capacity": 100,
        "road_access": False,
        "rail_access": False,
        "water_access": False,
        "dependencies": [],
        "expansion_directions": [],
    })


_TARGET_DISTRICTS = [
    "manufacturing",
    "warehousing",
    "container_terminal",
    "port",
    "utilities",
    "water_treatment",
    "administration",
    "inspection",
    "compliance",
    "research",
    "parking",
    "employee_facilities",
    "visitor_center",
    "truck_staging",
    "maintenance_yard",
    "forest",
    "green_buffer",
    "river_corridor",
]


def build_masterplan(seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict[str, District]:
    rng = random.Random(seed + 5001)

    width, depth = world_size

    center_x, center_y = 0.0, 0.0

    base_angle = rng.uniform(0.0, 2 * math.pi)
    base_dist = rng.uniform(15.0, 45.0)

    zone_positions: dict[str, tuple[float, float]] = {}

    preferred_angles: dict[str, float] = {
        "port": math.pi / 2,
        "container_terminal": math.pi / 4,
        "manufacturing": math.pi * 0.75,
        "warehousing": math.pi * 1.25,
        "truck_staging": math.pi * 0.5,
        "administration": 0.0,
        "parking": -math.pi / 4,
        "employee_facilities": -math.pi / 2,
        "research": math.pi,
        "river_corridor": -math.pi / 2,
        "forest": math.pi * 1.5,
        "green_buffer": -math.pi * 0.75,
    }

    placed_centers: list[tuple[float, float]] = []

    def _is_valid(x: float, y: float, radius: float) -> bool:
        if abs(x) + radius > width / 2 - 5.0 or abs(y) + radius > depth / 2 - 5.0:
            return False
        for cx, cy in placed_centers:
            if math.hypot(x - cx, y - cy) < (radius + 18.0):
                return False
        return True

    def _get_district_rule_from_name(zone: str, rng) -> dict[str, Any]:
        return _get_district_rule(zone)

    for zone in _TARGET_DISTRICTS:
        rule = _get_district_rule_from_name(zone, rng)
        radius = rule["radius"]

        target_angle = preferred_angles.get(zone, rng.uniform(0.0, 2 * math.pi))
        target_dist = base_dist + rng.uniform(-20.0, 20.0)

        best_x, best_y = None, None
        for _ in range(64):
            angle = target_angle + rng.uniform(-0.5, 0.5)
            dist = target_dist + rng.uniform(-25.0, 25.0)
            x = center_x + math.cos(angle) * dist
            y = center_y + math.sin(angle) * dist
            if _is_valid(x, y, radius):
                best_x, best_y = x, y
                break

        if best_x is None:
            best_x, best_y = center_x + rng.uniform(-width / 3, width / 3), center_y + rng.uniform(-depth / 3, depth / 3)

        zone_positions[zone] = (best_x, best_y)
        placed_centers.append((best_x, best_y))

    districts: dict[str, District] = {}
    for zone in _TARGET_DISTRICTS:
        rule = _get_district_rule_from_name(zone, rng)
        x, y = zone_positions[zone]
        area = round(math.pi * (rule["radius"] ** 2), 2)
        districts[zone] = District(
            id=zone,
            zone=zone,
            centerX=round(x, 2),
            centerY=round(y, 2),
            radius=rule["radius"],
            area=area,
            capacity=rule["capacity"],
            road_access=rule["road_access"],
            rail_access=rule["rail_access"],
            water_access=rule["water_access"],
            dependencies=list(rule.get("dependencies", [])),
            expansion_directions=list(rule.get("expansion_directions", [])),
            metadata={
                "seed": seed,
                "worldSize": {"width": width, "depth": depth},
            },
        )

    return districts


def masterplan_to_dict(districts: dict[str, District]) -> dict[str, Any]:
    return {
        "version": "2026.07.03",
        "generator": "masterplan-solver",
        "districts": {k: v.to_dict() for k, v in districts.items()},
    }



from scripts.blender.lib.primitives import _reset, _create_material


def build_districts_scene(bpy, seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict:
    from scripts.blender.generator.districts import build_masterplan

    districts = build_masterplan(seed, world_size)

    _reset(bpy)

    debug_mat = _create_material(bpy, "district_footprint", (0.80, 0.50, 0.20, 0.35))
    debug_mat.blend_method = "BLEND"
    debug_wire_mat = _create_material(bpy, "district_wire", (0.95, 0.65, 0.25, 1.0))

    for district in districts.values():
        cx = district.centerX
        cy = district.centerY
        radius = district.radius

        bpy.ops.mesh.primitive_circle_add(vertices=32, radius=radius, location=(cx, cy, 0.05))
        footprint = bpy.context.object
        footprint.name = f"DISTRICT_{district.id.upper()}_FOOTPRINT"
        footprint.data.materials.append(debug_wire_mat)

        bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, cy, 0.02))
        fill = bpy.context.object
        fill.name = f"DISTRICT_{district.id.upper()}_FILL"
        fill.dimensions = (radius * 2, radius * 2, 0.02)
        fill.data.materials.append(debug_mat)

        bpy.ops.object.text_add(location=(cx, cy, 0.5))
        label = bpy.context.object
        label.name = f"DISTRICT_{district.id.upper()}_LABEL"
        label.data.body = district.id.replace("_", " ").title()

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }


def build_districts_debug(bpy, seed: int, world_size: tuple[float, float] = (200.0, 200.0)) -> dict:
    return build_districts_scene(bpy, seed, world_size)
