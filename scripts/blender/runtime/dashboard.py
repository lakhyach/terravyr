"""Phase 6I — Operational diagnostics dashboard data."""

from __future__ import annotations

import random
from typing import Any, Dict


def build_dashboard(seed: int) -> Dict[str, Any]:
    rng = random.Random(seed + 52001)
    return {
        "version": "2026.07.04",
        "seed": seed,
        "build": {
            "profile": "development",
            "scene": "phase5",
            "lightingProfile": "midday",
            "cameraPreset": "dashboard",
            "phase": "phase6",
        },
        "validation": {
            "phase1": "passed",
            "phase2To4": "passed",
            "phase5": "passed",
            "phase6": "pending",
        },
        "artifacts": {
            "glb": "public/terravyr_twin_next.glb",
            "manifest": "public/terravyr_twin_next.manifest.json",
            "metadata": "public/terravyr_twin_next.metadata.json",
            "analytics": "public/terravyr_twin_next.analytics.json",
            "routes": "public/terravyr_twin_next.routes.json",
            "ai": "public/terravyr_twin_next.ai.json",
            "incidents": "public/terravyr_twin_next.incidents.json",
            "simulation": "public/terravyr_twin_next.simulation.json",
            "cameraTours": "public/terravyr_twin_next.camera_tours.json",
            "release": "public/terravyr_twin_next.release.json",
        },
        "simulationHealth": {
            "activeDistricts": 18,
            "activeIncidents": max(0, int(rng.gauss(2, 1))),
            "avgUtilization": round(max(0.0, rng.gauss(0.78, 0.12)), 3),
            "avgThroughput": round(max(0.0, rng.gauss(0.84, 0.10)), 3),
        },
        "runtimePerformance": {
            "loadTimeMs": round(rng.uniform(80, 220), 2),
            "memoryUsageMB": round(rng.uniform(45, 140), 2),
            "frameTimeMs": round(rng.uniform(6, 18), 3),
            "estimatedDrawCalls": max(1, int(rng.gauss(90, 20))),
        },
        "deterministic": True,
    }
