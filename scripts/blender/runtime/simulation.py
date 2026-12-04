"""Phase 5F — Live simulation deterministic data."""

from __future__ import annotations

import random
from typing import Any, Dict


def build_simulation(seed: int, districts: Dict[str, Any]) -> Dict[str, Any]:
    rng = random.Random(seed + 27001)
    simulation: Dict[str, Dict[str, Any]] = {}
    for district_id in districts:
        simulation[district_id] = {
            "tick": 0,
            "timeScale": rng.choice([1, 2, 4]),
            "paused": False,
            "production": {
                "outputPerHour": max(0, int(rng.gauss(120, 25))),
                "queueDepth": max(0, int(rng.gauss(10, 4))),
                "qualityYield": round(max(0.0, min(1.0, rng.gauss(0.97, 0.02))), 4),
            },
            "logistics": {
                "trucksActive": max(0, int(rng.gauss(14, 4))),
                "trucksQueued": max(0, int(rng.gauss(3, 2))),
                "avgWaitMinutes": max(0.0, round(rng.gauss(12.0, 5.0), 2)),
            },
            "maintenance": {
                "scheduledToday": max(0, int(rng.gauss(4, 2))),
                "overdue": max(0, int(rng.gauss(1, 1))),
                "meanTimeToRepairHours": max(0.1, round(rng.gauss(2.4, 0.8), 2)),
            },
            "inspections": {
                "pending": max(0, int(rng.gauss(6, 3))),
                "completedToday": max(0, int(rng.gauss(4, 2))),
                "failures": max(0, int(rng.gauss(0.4, 0.7))),
            },
            "inventory": {
                "rawUnits": max(0, int(rng.gauss(2400, 500))),
                "finishedUnits": max(0, int(rng.gauss(1800, 400))),
                "reorderLevel": max(0, int(rng.gauss(600, 150))),
            },
            "utilities": {
                "powerDrawMW": max(0.0, round(rng.gauss(12.5, 3.0), 2)),
                "waterConsumptionCubicM": max(0.0, round(rng.gauss(280.0, 55.0), 1)),
                "emissionsTonsPerHour": max(0.0, round(rng.gauss(1.6, 0.5), 3)),
            },
        }
    return {
        "version": "2026.07.04",
        "seed": seed,
        "timeScaleOptions": [1, 2, 4, 8, 16],
        "districts": simulation,
    }
