"""Phase 5 — Deterministic runtime data bootstrap.

Generate runtime JSON files from config without Blender.
Useful for React viewer, CI validation, and offline builds.
"""

from __future__ import annotations

import hashlib
import json
import random
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.blender.config import load_generator_config
from scripts.blender.runtime.metadata import build_scene_metadata
from scripts.blender.runtime.districts import build_district_intelligence
from scripts.blender.runtime.routes import build_routes
from scripts.blender.runtime.ai import build_ai_context
from scripts.blender.runtime.simulation import build_simulation
from scripts.blender.runtime.analytics import build_analytics
from scripts.blender.runtime.incidents import build_incidents
from scripts.blender.runtime.camera_tours import build_camera_tours
from scripts.blender.runtime.performance import build_runtime_performance


def deterministic_write(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, sort_keys=True), encoding="utf-8")


def export_runtime_files(config_dir: str | Path, out_dir: str | Path, profile_name: str = "development") -> dict[str, Path]:
    root = Path(out_dir)
    root.mkdir(parents=True, exist_ok=True)
    config = load_generator_config(Path(config_dir), profile_name)
    seed = int(config.data["masterplan.yaml"].get("generator", {}).get("seed", 0))
    districts = {k: {"centerX": v.get("centerX", 0), "centerY": v.get("centerY", 0)} for k, v in config.data["districts.yaml"].get("districts", {}).items()}

    intelligence = build_district_intelligence(seed, districts)
    scene_metadata = build_scene_metadata({}, seed)
    merged_metadata = {
        "version": "2026.07.04",
        "seed": seed,
        "worldSize": scene_metadata.get("worldSize", {}),
        "objectCount": scene_metadata.get("objectCount", 0),
        "objects": scene_metadata.get("objects", []),
        "districts": intelligence.get("districts", {}),
    }
    deterministic_write(root / "terravyr_twin_next.metadata.json", merged_metadata)
    deterministic_write(root / "terravyr_twin_next.district_intelligence.json", intelligence)

    routes = build_routes(seed, districts)
    deterministic_write(root / "terravyr_twin_next.routes.json", routes)

    ai_context = build_ai_context(seed, districts, intelligence)
    deterministic_write(root / "terravyr_twin_next.ai.json", ai_context)

    simulation = build_simulation(seed, districts)
    deterministic_write(root / "terravyr_twin_next.simulation.json", simulation)

    analytics = build_analytics(seed, districts)
    deterministic_write(root / "terravyr_twin_next.analytics.json", analytics)

    incidents = build_incidents(seed, districts)
    deterministic_write(root / "terravyr_twin_next.incidents.json", incidents)

    camera_tours = build_camera_tours(seed)
    deterministic_write(root / "terravyr_twin_next.camera_tours.json", camera_tours)

    performance = build_runtime_performance({}, seed)
    deterministic_write(root / "terravyr_twin_next.runtime_performance.json", performance)

    return {
        "metadata": root / "terravyr_twin_next.metadata.json",
        "districtIntelligence": root / "terravyr_twin_next.district_intelligence.json",
        "routes": root / "terravyr_twin_next.routes.json",
        "ai": root / "terravyr_twin_next.ai.json",
        "simulation": root / "terravyr_twin_next.simulation.json",
        "analytics": root / "terravyr_twin_next.analytics.json",
        "incidents": root / "terravyr_twin_next.incidents.json",
        "cameraTours": root / "terravyr_twin_next.camera_tours.json",
        "runtimePerformance": root / "terravyr_twin_next.runtime_performance.json",
    }


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Export deterministic runtime metadata for Terravyr twin.")
    parser.add_argument("--config-dir", default=str(ROOT / "scripts" / "blender" / "config"))
    parser.add_argument("--out", default=str(Path(__file__).resolve().parent.parent / "public"))
    parser.add_argument("--profile", default="development")
    args = parser.parse_args()
    paths = export_runtime_files(args.config_dir, args.out, args.profile)
    print(json.dumps({k: str(v) for k, v in paths.items()}, indent=2, sort_keys=True))
