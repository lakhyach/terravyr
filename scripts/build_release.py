"""Phase 6G — Build and release pipeline for Terravyr twin."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.blender.config import load_generator_config  # noqa: E402
from scripts.blender.runtime.api.layer import RuntimeAPI  # noqa: E402


def build_release_manifest(profile: str = "development", scene: str = "phase5", lighting_profile: str = "midday", camera_preset: str = "dashboard") -> dict[str, Any]:
    config = load_generator_config(ROOT / "scripts" / "blender" / "config", profile)
    runtime = RuntimeAPI(config.seed, {})
    return {
        "version": "2026.07.04",
        "profile": profile,
        "scene": scene,
        "lightingProfile": lighting_profile,
        "cameraPreset": camera_preset,
        "seed": config.seed,
        "apiVersion": RuntimeAPI.version_info()["apiVersion"],
        "generatorVersion": "2.0.0",
        "artifacts": [
            "public/terravyr_twin_next.glb",
            "public/terravyr_twin_next.manifest.json",
            "public/terravyr_twin_next.metadata.json",
            "public/terravyr_twin_next.analytics.json",
            "public/terravyr_twin_next.routes.json",
            "public/terravyr_twin_next.incidents.json",
            "public/terravyr_twin_next.ai.json",
            "public/terravyr_twin_next.simulation.json",
            "public/terravyr_twin_next.camera_tours.json",
            "public/terravyr_twin_next.runtime_performance.json",
        ],
        "runtimeSummary": runtime.summarize(),
    }


def write_release_manifest(path: Path, profile: str, scene: str, lighting_profile: str, camera_preset: str) -> None:
    data = build_release_manifest(profile=profile, scene=scene, lighting_profile=lighting_profile, camera_preset=camera_preset)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, sort_keys=True), encoding="utf-8")


def main() -> int:
    public = ROOT / "public"
    write_release_manifest(
        public / "terravyr_twin_next.release.json",
        profile="development",
        scene="phase5",
        lighting_profile="midday",
        camera_preset="dashboard",
    )
    print(str(public / "terravyr_twin_next.release.json"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
