"""Phase 5J — Camera tour exporter."""

from __future__ import annotations

import random
from typing import Any, Dict, List, Tuple


def _point(seed: int, idx: int, fallback: Tuple[float, float, float]) -> Tuple[float, float, float]:
    rng = random.Random(seed + idx * 173 + 31)
    return (
        fallback[0] + rng.uniform(-2.0, 2.0),
        fallback[1] + rng.uniform(-2.0, 2.0),
        fallback[2] + rng.uniform(-1.5, 1.5),
    )


def build_camera_tours(seed: int) -> Dict[str, Any]:
    rng = random.Random(seed + 31001)
    base_tours: Dict[str, List[Dict[str, Any]]] = {
        "executive_overview": [
            {"location": _point(seed, 0, (22.0, 18.0, 18.0)), "target": (0.0, 0.0, 0.0), "fov": 38, "duration": 6.0},
            {"location": _point(seed, 1, (55.0, -65.0, 28.0)), "target": (0.0, 0.0, 0.0), "fov": 36, "duration": 8.0},
        ],
        "manufacturing": [
            {"location": _point(seed, 10, (-35.0, 10.0, 10.0)), "target": (-35.0, 10.0, 0.0), "fov": 40, "duration": 7.0},
            {"location": _point(seed, 11, (-20.0, -5.0, 7.0)), "target": (-35.0, 10.0, 0.0), "fov": 42, "duration": 7.0},
        ],
        "port": [
            {"location": _point(seed, 20, (22.0, 38.0, 16.0)), "target": (22.0, 38.0, 0.0), "fov": 45, "duration": 8.0},
            {"location": _point(seed, 21, (18.0, 15.0, 12.0)), "target": (18.0, 15.0, 0.0), "fov": 45, "duration": 8.0},
        ],
        "warehouse": [
            {"location": _point(seed, 30, (-25.0, 25.0, 10.0)), "target": (-25.0, 25.0, 0.0), "fov": 40, "duration": 7.0},
            {"location": _point(seed, 31, (-12.0, 10.0, 9.0)), "target": (-25.0, 25.0, 0.0), "fov": 42, "duration": 7.0},
        ],
        "utilities": [
            {"location": _point(seed, 40, (-15.0, -40.0, 10.0)), "target": (-15.0, -40.0, 0.0), "fov": 40, "duration": 7.0},
            {"location": _point(seed, 41, (20.0, -55.0, 10.0)), "target": (-15.0, -40.0, 0.0), "fov": 42, "duration": 7.0},
        ],
        "compliance": [
            {"location": _point(seed, 50, (-5.0, -12.0, 16.0)), "target": (-5.0, -12.0, 0.0), "fov": 38, "duration": 8.0},
            {"location": _point(seed, 51, (12.0, -25.0, 14.0)), "target": (-5.0, -12.0, 0.0), "fov": 40, "duration": 7.0},
        ],
        "marketing": [
            {"location": _point(seed, 60, (55.0, -65.0, 28.0)), "target": (0.0, 0.0, 0.0), "fov": 36, "duration": 10.0},
            {"location": _point(seed, 61, (32.0, -28.0, 20.0)), "target": (-15.0, -25.0, 0.0), "fov": 40, "duration": 8.0},
        ],
    }

    tours: Dict[str, Any] = {}
    for name, frames in base_tours.items():
        tours[name] = {
            "name": name.replace("_", " ").title(),
            "seed": seed,
            "loop": rng.choice([True, False]),
            "keyframes": [
                {
                    "location": [round(v, 3) for v in frame["location"]],
                    "target": [round(v, 3) for v in frame["target"]],
                    "fov": int(frame["fov"]),
                    "durationSeconds": round(frame["duration"], 2),
                }
                for frame in frames
            ],
        }
    return {
        "version": "2026.07.04",
        "seed": seed,
        "tourCount": len(tours),
        "tours": tours,
    }
