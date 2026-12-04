"""Phase 5I — Time system data."""

from __future__ import annotations

import random
from typing import Any, Dict


def build_time_system(seed: int) -> Dict[str, Any]:
    rng = random.Random(seed + 30001)
    return {
        "version": "2026.07.04",
        "seed": seed,
        "mode": rng.choice(["paused", "playing"]),
        "timeScale": rng.choice([1, 2, 4, 8]),
        "currentTick": max(0, int(rng.gauss(1200, 300))),
        "deterministic": True,
        "supportedModes": ["pause", "play", "fast_forward", "rewind"],
        "supportedTimeScales": [1, 2, 4, 8, 16],
    }
