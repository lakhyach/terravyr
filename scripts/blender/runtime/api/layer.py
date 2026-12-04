"""Phase 6A — Versioned runtime API layer."""

from __future__ import annotations

import random
from typing import Any, Dict


class RuntimeAPI:
    def __init__(self, seed: int, data: Dict[str, Any] | None = None):
        self.seed = seed
        self.version = "2026.07.04"
        self.data = data or {}

    @staticmethod
    def version_info() -> Dict[str, str]:
        return {
            "apiVersion": "2026.07.04",
            "schemaVersion": "2026.07.04",
            "generatorVersion": "2.0.0",
        }

    def metadata(self, district_id: str | None = None, object_id: str | None = None) -> Dict[str, Any]:
        metadata = self.data.get("metadata", {})
        if district_id:
            return {"districtId": district_id, "objects": [o for o in metadata.get("objects", []) if o.get("district") == district_id]}
        if object_id:
            for obj in metadata.get("objects", []):
                if obj.get("id") == object_id:
                    return obj
            return {}
        return metadata

    def district_intelligence(self, district_id: str | None = None) -> Dict[str, Any]:
        intelligence = self.data.get("districtIntelligence", {})
        if district_id:
            return {"districtId": district_id, "intelligence": intelligence.get("districts", {}).get(district_id, {})}
        return intelligence

    def routes(self, route_type: str | None = None) -> Dict[str, Any]:
        routes = self.data.get("routes", {})
        if route_type:
            return {"routeType": route_type, "routes": routes.get(route_type, [])}
        return routes

    def analytics(self, district_id: str | None = None) -> Dict[str, Any]:
        analytics = self.data.get("analytics", {})
        if district_id:
            return {k: {district_id: v} for k, v in analytics.items() if isinstance(v, dict)}
        return analytics

    def incidents(self, district_id: str | None = None) -> Dict[str, Any]:
        incidents = self.data.get("incidents", {})
        if district_id:
            return {"districtId": district_id, "incidents": [i for i in incidents.get("incidents", []) if i.get("district") == district_id]}
        return incidents

    def simulation(self, district_id: str | None = None) -> Dict[str, Any]:
        simulation = self.data.get("simulation", {})
        if district_id:
            return {"districtId": district_id, "simulation": simulation.get("districts", {}).get(district_id, {})}
        return simulation

    def ai(self, district_id: str | None = None) -> Dict[str, Any]:
        ai = self.data.get("ai", {})
        if district_id:
            return {"districtId": district_id, "context": ai.get("districts", {}).get(district_id, {})}
        return ai

    def camera_tours(self, tour_name: str | None = None) -> Dict[str, Any]:
        tours = self.data.get("cameraTours", {})
        if tour_name:
            return {"tourName": tour_name, "tour": tours.get("tours", {}).get(tour_name, {})}
        return tours

    def runtime_performance(self) -> Dict[str, Any]:
        return self.data.get("runtimePerformance", {})

    def summarize(self) -> Dict[str, Any]:
        return {
            "seed": self.seed,
            "version": self.version,
            "apiVersion": RuntimeAPI.version_info()["apiVersion"],
            "availableDomains": ["metadata", "districtIntelligence", "routes", "analytics", "incidents", "simulation", "ai", "cameraTours", "runtimePerformance"],
            "dataPresent": {k: bool(self.data.get(k)) for k in ["metadata", "districtIntelligence", "routes", "analytics", "incidents", "simulation", "ai", "cameraTours", "runtimePerformance"]},
        }
