"""Phase 6D — Observability instrumentation."""

from __future__ import annotations

import time
from typing import Any, Dict


class RuntimeObservability:
    def __init__(self, seed: int):
        self.seed = seed
        self.markers: list[dict[str, Any]] = []

    def mark(self, name: str, payload: dict[str, Any] | None = None) -> None:
        self.markers.append({
            "name": name,
            "payload": payload or {},
            "wallTimeMs": round(time.perf_counter() * 1000, 3),
        })

    def snapshot(self) -> Dict[str, Any]:
        return {
            "version": "2026.07.04",
            "seed": self.seed,
            "markers": self.markers[-200:],
            "markerCount": len(self.markers),
        }
