"""Phase 5B — District intelligence exporter."""

from __future__ import annotations

import random
from typing import Any, Dict, List


def build_district_intelligence(seed: int, districts: Dict[str, Any]) -> Dict[str, Any]:
    rng = random.Random(seed + 24001)
    intelligence: Dict[str, Dict[str, Any]] = {}
    for district_id, district in districts.items():
        base = {
            "productionRate": max(0, int(rng.gauss(120, 30))),
            "utilization": round(max(0.0, min(1.0, rng.gauss(0.78, 0.12))), 3),
            "downtimeHours": max(0.0, round(rng.gauss(4.0, 1.5), 2)),
            "maintenanceBacklog": max(0, int(rng.gauss(3, 2))),
            "staffCount": max(0, int(rng.gauss(45, 15))),
            "shiftCount": rng.choice([1, 2, 3]),
            "status": rng.choice(["operational", "operational", "operational", "degraded", "maintenance"]),
        }

        if district_id == "port":
            base.update({
                "vesselStatus": rng.choice(["berthed", "at_anchor", "departed", "inbound"]),
                "containerCount": max(0, int(rng.gauss(240, 60))),
                "craneUtilization": round(max(0.0, min(1.0, rng.gauss(0.65, 0.15))), 3),
            })
        elif district_id == "container_terminal":
            base.update({
                "containerCount": max(0, int(rng.gauss(320, 80))),
                "truckQueueLength": max(0, int(rng.gauss(8, 4))),
                "gateStatus": rng.choice(["open", "open", "congested", "maintenance"]),
                "craneUtilization": round(max(0.0, min(1.0, rng.gauss(0.72, 0.12))), 3),
            })
        elif district_id == "warehousing":
            base.update({
                "occupancy": round(max(0.0, min(1.0, rng.gauss(0.82, 0.08))), 3),
                "throughput": max(0, int(rng.gauss(500, 120))),
                "inventory": max(0, int(rng.gauss(1200, 300))),
            })
        elif district_id == "utilities":
            base.update({
                "powerLoadMW": round(max(0.0, rng.gauss(14.5, 3.0)), 2),
                "waterUsageCubicM": max(0.0, round(rng.gauss(320.0, 60.0), 1)),
                "emissionsTons": max(0.0, round(rng.gauss(1.8, 0.6), 2)),
            })
        elif district_id == "administration":
            base.update({
                "visitorCount": max(0, int(rng.gauss(12, 5))),
                "securityAlerts": max(0, int(rng.gauss(0.5, 1.0))),
                "parkingOccupancy": round(max(0.0, min(1.0, rng.gauss(0.55, 0.15))), 3),
            })
        elif district_id in ("manufacturing", "truck_staging", "research", "inspection"):
            base.update({
                "equipmentCount": max(1, int(rng.gauss(18, 5))),
                "activeProcesses": max(0, int(rng.gauss(6, 2))),
            })

        intelligence[district_id] = base

    return {
        "version": "2026.07.04",
        "seed": seed,
        "districts": intelligence,
    }
