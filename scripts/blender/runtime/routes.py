"""Phase 5D — Route visualization data exporter."""

from __future__ import annotations

import random
from typing import Any, Dict, List


def _district_center(district_id: str, districts: Dict[str, Any], default=(0.0, 0.0)) -> tuple:
    d = districts.get(district_id)
    if isinstance(d, dict):
        return (d.get("centerX", default[0]), d.get("centerY", default[1]))
    return default


def build_routes(seed: int, districts: Dict[str, Any]) -> Dict[str, Any]:
    rng = random.Random(seed + 25001)
    routes: Dict[str, Dict[str, Any]] = {}

    truck_pairs = [
        ("warehousing", "truck_staging"), ("manufacturing", "truck_staging"),
        ("container_terminal", "truck_staging"), ("port", "truck_staging"),
        ("warehousing", "container_terminal"),
    ]
    rail_pairs = [
        ("manufacturing", "container_terminal"), ("port", "rail"),
        ("warehousing", "rail"), ("utilities", "rail"),
    ]
    worker_pairs = [
        ("employee_facilities", "manufacturing"), ("employee_facilities", "warehousing"),
        ("parking", "administration"), ("parking", "research"),
    ]
    inspection_pairs = [
        ("inspection", "manufacturing"), ("inspection", "container_terminal"),
        ("compliance", "port"), ("inspection", "utilities"),
    ]
    maintenance_pairs = [
        ("maintenance_yard", "manufacturing"), ("maintenance_yard", "utilities"),
        ("maintenance_yard", "port"), ("maintenance_yard", "container_terminal"),
    ]
    emergency_pairs = [
        ("administration", "manufacturing"), ("port", "container_terminal"),
        ("utilities", "manufacturing"),
    ]

    route_types = {
        "truck": truck_pairs,
        "rail": rail_pairs,
        "worker": worker_pairs,
        "inspection": inspection_pairs,
        "maintenance": maintenance_pairs,
        "emergency": emergency_pairs,
    }

    for route_type, pairs in route_types.items():
        route_list = []
        for i, (src, dst) in enumerate(pairs):
            waypoints = [
                [round(v, 3) for v in _district_center(src, districts)],
                [round(v, 3) for v in _district_center(dst, districts)],
            ]
            route_list.append({
                "id": f"{route_type.upper()}_ROUTE_{i + 1:03d}",
                "type": route_type,
                "source": src,
                "destination": dst,
                "waypoints": waypoints,
                "status": rng.choice(["active", "active", "active", "congested", "blocked"]),
                "averageSpeed": round(rng.uniform(15.0, 65.0), 2),
                "flowPerHour": max(0, int(rng.gauss(12, 4))),
            })
        routes[route_type] = route_list

    return {
        "version": "2026.07.04",
        "seed": seed,
        "routeTypes": list(routes.keys()),
        "routes": routes,
    }
