"""Phase 5G — Analytics exporter."""

from __future__ import annotations

import random
from typing import Any, Dict


def build_analytics(seed: int, districts: Dict[str, Any]) -> Dict[str, Any]:
    rng = random.Random(seed + 28001)
    throughput: Dict[str, float] = {}
    utilization: Dict[str, float] = {}
    congestion: Dict[str, float] = {}
    occupancy: Dict[str, float] = {}
    emissions: Dict[str, float] = {}
    energy: Dict[str, float] = {}
    maintenance_backlog: Dict[str, int] = {}

    for district_id in districts:
        throughput[district_id] = round(max(0.0, rng.gauss(0.84, 0.12)), 3)
        utilization[district_id] = round(max(0.0, rng.gauss(0.78, 0.14)), 3)
        congestion[district_id] = round(max(0.0, rng.gauss(0.25, 0.18)), 3)
        occupancy[district_id] = round(max(0.0, rng.gauss(0.70, 0.16)), 3)
        emissions[district_id] = round(max(0.0, rng.gauss(1.4, 0.7)), 3)
        energy[district_id] = round(max(0.0, rng.gauss(14.0, 4.0)), 2)
        maintenance_backlog[district_id] = max(0, int(rng.gauss(3, 2)))

    return {
        "version": "2026.07.04",
        "seed": seed,
        "throughput": throughput,
        "utilization": utilization,
        "congestion": congestion,
        "occupancy": occupancy,
        "emissions": emissions,
        "energy": energy,
        "maintenanceBacklog": maintenance_backlog,
        "global": {
            "overallUtilization": round(max(0.0, rng.gauss(0.79, 0.1)), 3),
            "activeIncidents": max(0, int(rng.gauss(1.4, 1.1))),
            "safetyScore": round(max(0.0, min(1.0, rng.gauss(0.94, 0.04))), 3),
        },
    }
