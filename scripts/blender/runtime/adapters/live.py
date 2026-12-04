"""Phase 6C — Live data adapter interfaces and deterministic mocks."""

from __future__ import annotations

import random
from typing import Any, Dict


class LiveDataAdapter:
    def __init__(self, seed: int, district_id: str | None = None):
        self.seed = seed
        self.district_id = district_id

    def read(self) -> Dict[str, Any]: ...
    def write(self, payload: Dict[str, Any]) -> Dict[str, Any]: ...
    def health(self) -> Dict[str, Any]: ...


class ERPAdapter(LiveDataAdapter):
    def read(self) -> Dict[str, Any]:
        rng = random.Random(self.seed + 41001)
        return {"source": "erp", "districtId": self.district_id, "workOrders": max(0, int(rng.gauss(18, 4))), "inventorySync": rng.choice([True, False]), "status": "ok"}

    def write(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        return {"source": "erp", "written": True, "districtId": self.district_id, "payload": payload}

    def health(self) -> Dict[str, Any]:
        return {"source": "erp", "status": "ok", "latencyMs": round(random.Random(self.seed).uniform(12, 35), 2)}


class MESAdapter(LiveDataAdapter):
    def read(self) -> Dict[str, Any]:
        rng = random.Random(self.seed + 42001)
        return {"source": "mes", "districtId": self.district_id, "activeProcesses": max(0, int(rng.gauss(8, 2))), "qualityYield": round(max(0.0, rng.gauss(0.97, 0.02)), 4), "status": "ok"}

    def write(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        return {"source": "mes", "written": True, "districtId": self.district_id, "payload": payload}

    def health(self) -> Dict[str, Any]:
        return {"source": "mes", "status": "ok", "latencyMs": round(random.Random(self.seed + 1).uniform(8, 28), 2)}


class TMSAdapter(LiveDataAdapter):
    def read(self) -> Dict[str, Any]:
        rng = random.Random(self.seed + 43001)
        return {"source": "tms", "districtId": self.district_id, "fleetSize": max(0, int(rng.gauss(22, 5))), "avgSpeedKph": round(max(0.0, rng.gauss(42, 8)), 2), "status": "ok"}

    def write(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        return {"source": "tms", "written": True, "districtId": self.district_id, "payload": payload}

    def health(self) -> Dict[str, Any]:
        return {"source": "tms", "status": "ok", "latencyMs": round(random.Random(self.seed + 2).uniform(18, 50), 2)}


class IoTAdapter(LiveDataAdapter):
    def read(self) -> Dict[str, Any]:
        rng = random.Random(self.seed + 44001)
        return {"source": "iot", "districtId": self.district_id, "sensorCount": max(0, int(rng.gauss(120, 25))), "alertCount": max(0, int(rng.gauss(2, 2))), "status": "ok"}

    def write(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        return {"source": "iot", "written": True, "districtId": self.district_id, "payload": payload}

    def health(self) -> Dict[str, Any]:
        return {"source": "iot", "status": "ok", "latencyMs": round(random.Random(self.seed + 3).uniform(4, 12), 2)}


_ADAPTERS = {
    "erp": ERPAdapter,
    "mes": MESAdapter,
    "tms": TMSAdapter,
    "iot": IoTAdapter,
}


def get_adapter(source: str, seed: int, district_id: str | None = None) -> LiveDataAdapter:
    cls = _ADAPTERS.get(source)
    if not cls:
        raise KeyError(f"Unknown adapter: {source}")
    return cls(seed=seed, district_id=district_id)


def build_adapter_telemetry(seed: int, district_id: str | None = None) -> Dict[str, Any]:
    telemetry = {}
    for source, cls in _ADAPTERS.items():
        adapter = cls(seed=seed + hash(source) % 1000, district_id=district_id)
        telemetry[source] = {"read": adapter.read(), "health": adapter.health()}
    return {
        "version": "2026.07.04",
        "seed": seed,
        "districtId": district_id,
        "sources": list(_ADAPTERS.keys()),
        "telemetry": telemetry,
        "adapterStatus": "ok",
    }
