"""Phase 3L — Camera presets for cinematic composition."""

from __future__ import annotations

import random


PRESETS = {
    "dashboard": {"location": (18.0, -22.0, 16.0), "target": (0.0, 0.0, 0.0), "fov": 42},
    "risk_intelligence": {"location": (32.0, -28.0, 20.0), "target": (-15.0, -25.0, 0.0), "fov": 40},
    "executive": {"location": (22.0, 18.0, 18.0), "target": (0.0, 0.0, 0.0), "fov": 38},
    "marketing_hero": {"location": (55.0, -65.0, 28.0), "target": (0.0, 0.0, 0.0), "fov": 36},
    "screenshot": {"location": (18.0, -15.0, 14.0), "target": (0.0, 0.0, 0.0), "fov": 42},
    "cinematic_orbit": {"location": (18.0, -22.0, 16.0), "target": (0.0, 0.0, 0.0), "fov": 42},
}


def get_preset(name: str, seed: int) -> dict:
    rng = random.Random(seed + 14001)
    preset = dict(PRESETS.get(name, PRESETS["dashboard"]))
    jitter = 1.5
    loc = preset["location"]
    preset["location"] = (
        loc[0] + rng.uniform(-jitter, jitter),
        loc[1] + rng.uniform(-jitter, jitter),
        loc[2] + rng.uniform(-jitter, jitter),
    )
    return preset
