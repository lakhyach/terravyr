"""Phase 5A — Scene metadata runtime exporter."""

from __future__ import annotations

import random
from typing import Any, Dict, List


def _has_bpy(bpy):
    return hasattr(bpy, "ops") and hasattr(bpy, "data") and hasattr(bpy, "context")


def _reset(bpy):
    if not _has_bpy(bpy):
        return
    try:
        bpy.ops.object.select_all(action="SELECT")
        bpy.ops.object.delete()
    except Exception:
        pass


def _create_material(bpy, name: str, color: tuple[float, float, float, float]):
    if not _has_bpy(bpy):
        return None
    material = bpy.data.materials.new(name)
    material.diffuse_color = color
    return material


def _box(bpy, name: str, width: float, length: float, height: float, location: tuple[float, float, float], material):
    if not _has_bpy(bpy):
        return None
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (width, length, max(height, 0.08))
    if material is not None:
        obj.data.materials.append(material)
    return obj


_DISTRICT_TYPES = [
    "manufacturing", "warehousing", "container_terminal", "port", "utilities",
    "water_treatment", "administration", "inspection", "compliance", "research",
    "parking", "employee_facilities", "visitor_center", "truck_staging",
    "maintenance_yard", "forest", "green_buffer", "river_corridor",
]
_ASSET_TYPES = [
    "factory", "warehouse", "crane", "container", "tank", "pipe",
    "ship", "vehicle", "tree", "worker", "office", "utility",
]
_ZONE_SUBTYPES = {
    "factory": ["production_hall", "boiler_house", "cooling_tower", "loading_dock"],
    "warehouse": ["storage", "cross_dock", "loading_court", "trailer_staging"],
    "crane": ["rtg", "sts", "mobile"],
    "container": ["stack", "stack_2high", "stack_3high"],
    "tank": ["storage", "processing", "fuel"],
    "pipe": ["rack", "underground", "overhead"],
    "ship": ["cargo", "tanker", "container_vessel"],
    "vehicle": ["truck", "car", "bus", "forklift"],
    "tree": ["deciduous", "conifer", "palm"],
    "worker": ["engineer", "inspector", "operator", "security", "office_staff"],
    "office": ["hq", "admin", "visitor", "logistics"],
    "utility": ["substation", "solar", "wind", "transformer"],
}


def _district_for(obj_name: str, rng: random.Random, seed: int) -> str:
    if obj_name.startswith("MANUFACTURING"):
        return "manufacturing"
    if obj_name.startswith("WAREHOUSE"):
        return "warehousing"
    if obj_name.startswith("CONTAINER") or obj_name.startswith("CRANE"):
        return "container_terminal"
    if obj_name.startswith("PORT"):
        return "port"
    if obj_name.startswith("UTILITY") or obj_name.startswith("SOLAR") or obj_name.startswith("PIPE") or obj_name.startswith("WIND"):
        return "utilities"
    if obj_name.startswith("HQ") or obj_name.startswith("OFFICE") or obj_name.startswith("VISITOR") or obj_name.startswith("LANDSCAPED") or obj_name.startswith("EXECUTIVE"):
        return "administration"
    if obj_name.startswith("TREE"):
        return "forest"
    if obj_name.startswith("WORKER") or obj_name.startswith("VEHICLE") or obj_name.startswith("SHIP"):
        return rng.choice(_DISTRICT_TYPES)
    return rng.choice(_DISTRICT_TYPES)


def _asset_key(obj_name: str, subtype: str) -> str:
    prefix_map = {
        "factory": "asset_factory_hall",
        "warehouse": "asset_warehouse_bay",
        "crane": "asset_crane_rtg",
        "office": "asset_office_tower",
        "substation": "asset_substation",
        "solar": "asset_solar_panel",
        "wind": "asset_wind_turbine",
        "tree": "asset_tree_deciduous",
        "truck": "asset_truck",
        "ship": "asset_ship",
        "tank": "asset_tank",
        "pipe": "asset_pipe_rack",
    }
    for key, value in prefix_map.items():
        if obj_name.lower().startswith(key):
            return value
    return f"asset_{subtype}"


def build_scene_metadata(bpy, seed: int) -> Dict[str, Any]:
    _reset(bpy)

    width = 200.0
    depth = 200.0

    materials = {
        "factory_hall": _create_material(bpy, "factory_hall", (0.44, 0.46, 0.48, 1.0)),
        "warehouse_primary": _create_material(bpy, "warehouse_primary", (0.48, 0.48, 0.46, 1.0)),
        "tree_trunk": _create_material(bpy, "tree_trunk", (0.35, 0.22, 0.12, 1.0)),
    }

    count = 40
    for i in range(count):
        names = ["factory_hall", "warehouse_primary", "tree_trunk"]
        mat = materials[names[i % len(names)]]
        _box(bpy, f"META_OBJ_{i + 1:03d}", 1.0, 1.0, 1.0, (float(i % 10) * 5.0 - 25.0, float(i // 10) * 5.0 - 25.0, 0.5), mat)

    rng = random.Random(seed + 23001)
    objects_meta: List[Dict[str, Any]] = []
    for i, obj in enumerate(bpy.data.objects if _has_bpy(bpy) else []):
        if obj.type != "MESH":
            continue
        subtype = rng.choice(_ASSET_TYPES)
        possible_subtypes = _ZONE_SUBTYPES.get(subtype, ["generic"])
        subtype = rng.choice(possible_subtypes)
        district = _district_for(obj.name, rng, seed)
        asset_key = _asset_key(obj.name, subtype)
        capacity = max(1, int(rng.uniform(10, 500)))
        status = rng.choice(["operational", "operational", "operational", "maintenance", "standby"])
        parent = None
        if i > 0:
            parent = objects_meta[i - 1]["id"]
        dependencies = []
        if subtype.startswith("production"):
            dependencies = ["utilities", "logistics"]
        elif subtype in ["loading_dock", "loading_court"]:
            dependencies = ["warehousing", "transportation"]
        objects_meta.append(
            {
                "id": obj.name,
                "district": district,
                "type": subtype,
                "subtype": subtype,
                "assetKey": asset_key,
                "capacity": capacity,
                "status": status,
                "parent": parent,
                "dependencies": dependencies,
                "maintenanceIntervalDays": max(1, int(rng.uniform(7, 90))),
                "position": [round(obj.location.x, 3), round(obj.location.y, 3), round(obj.location.z, 3)],
            }
        )

    return {
        "version": "2026.07.04",
        "seed": seed,
        "worldSize": {"width": width, "depth": depth},
        "objectCount": len(objects_meta),
        "objects": objects_meta[:500],
    }


def write_metadata(path: str, data: Dict[str, Any]) -> None:
    from pathlib import Path
    import json
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, indent=2, sort_keys=True), encoding="utf-8")
