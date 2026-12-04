"""Phase 5H — Incident framework data."""

from __future__ import annotations

import random
from typing import Any, Dict, List


_INCIDENT_TYPES = [
    "equipment_failure",
    "power_outage",
    "road_closure",
    "container_congestion",
    "rail_blockage",
    "worker_shortage",
    "fire_drill",
]


def _affected_systems(incident_type: str) -> List[str]:
    mapping = {
        "equipment_failure": ["manufacturing", "maintenance"],
        "power_outage": ["utilities", "manufacturing", "administration"],
        "road_closure": ["truck_staging", "warehousing", "manufacturing"],
        "container_congestion": ["container_terminal", "port"],
        "rail_blockage": ["manufacturing", "warehousing", "utilities"],
        "worker_shortage": ["manufacturing", "warehousing", "port"],
        "fire_drill": ["manufacturing", "warehousing", "employee_facilities"],
    }
    return mapping.get(incident_type, ["manufacturing"])


def build_incidents(seed: int, districts: Dict[str, Any]) -> Dict[str, Any]:
    rng = random.Random(seed + 29001)
    incidents: List[Dict[str, Any]] = []
    count = max(1, min(6, int(rng.gauss(3, 1.5))))
    for i in range(count):
        incident_type = rng.choice(_INCIDENT_TYPES)
        districts_list = list(districts.keys())
        district = rng.choice(districts_list)
        duration = max(1, int(rng.gauss(45, 20)))
        severity = rng.choice(["low", "medium", "high", "critical"])
        incidents.append(
            {
                "id": f"INC_{i + 1:03d}",
                "type": incident_type,
                "district": district,
                "affectedSystems": _affected_systems(incident_type),
                "severity": severity,
                "status": rng.choice(["active", "acknowledged", "resolved"]),
                "durationMinutes": duration,
                "kpiImpact": {
                    "throughputDelta": round(rng.uniform(-0.35, 0.0), 3),
                    "utilizationDelta": round(rng.uniform(-0.25, 0.0), 3),
                },
                "escalationPath": rng.choice(["supervisor", "shift_manager", "site_director"]),
            }
        )
    return {
        "version": "2026.07.04",
        "seed": seed,
        "incidentCount": len(incidents),
        "incidents": incidents,
    }
