"""Phase 5 runtime composer."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

from scripts.blender.runtime.metadata import build_scene_metadata, write_metadata
from scripts.blender.runtime.districts import build_district_intelligence
from scripts.blender.runtime.routes import build_routes
from scripts.blender.runtime.ai import build_ai_context
from scripts.blender.runtime.simulation import build_simulation
from scripts.blender.runtime.analytics import build_analytics
from scripts.blender.runtime.incidents import build_incidents
from scripts.blender.runtime.camera_tours import build_camera_tours
from scripts.blender.runtime.performance import build_runtime_performance


def build_phase5_outputs(
    bpy,
    seed: int,
    districts: Dict[str, Any],
    out_dir: str | None = None,
) -> Dict[str, Any]:
    district_intelligence = build_district_intelligence(seed, districts)
    routes = build_routes(seed, districts)
    ai_context = build_ai_context(seed, districts, district_intelligence)
    simulation = build_simulation(seed, districts)
    analytics = build_analytics(seed, districts)
    incidents = build_incidents(seed, districts)
    camera_tours = build_camera_tours(seed)
    scene_metadata = build_scene_metadata(bpy, seed)
    performance = build_runtime_performance(bpy, seed)

    outputs = {
        "metadata": scene_metadata,
        "districtIntelligence": district_intelligence,
        "routes": routes,
        "ai": ai_context,
        "simulation": simulation,
        "analytics": analytics,
        "incidents": incidents,
        "cameraTours": camera_tours,
        "performance": performance,
    }

    if out_dir:
        base = Path(out_dir)
        write_metadata(str(base / "terravyr_twin_next.metadata.json"), scene_metadata)
        write_metadata(str(base / "terravyr_twin_next.analytics.json"), analytics)
        write_metadata(str(base / "terravyr_twin_next.routes.json"), routes)
        write_metadata(str(base / "terravyr_twin_next.incidents.json"), incidents)
        write_metadata(str(base / "terravyr_twin_next.ai.json"), ai_context)
        write_metadata(str(base / "terravyr_twin_next.simulation.json"), simulation)
        write_metadata(str(base / "terravyr_twin_next.camera_tours.json"), camera_tours)
        outputs["written"] = True

    return outputs
