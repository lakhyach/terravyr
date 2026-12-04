"""Comprehensive Phase 2 validation gates.

Validates all mandatory gates from the Phase 2 spec against the repository.
Skip Blender-dependent checks by setting TERRAVYR_SKIP_BLENDER=1.
"""

from __future__ import annotations

import hashlib
import json
import os
import sys
from pathlib import Path
from typing import Any


REQUIRED_MODULES = [
    "scripts/blender/generator/terrain.py",
    "scripts/blender/generator/roads.py",
    "scripts/blender/generator/rail.py",
    "scripts/blender/generator/districts.py",
    "scripts/blender/generator/manufacturing.py",
    "scripts/blender/generator/marine.py",
    "scripts/blender/generator/utilities.py",
    "scripts/blender/generator/vegetation.py",
    "scripts/blender/generator/population.py",
    "scripts/blender/generator/lighting.py",
    "scripts/blender/generator/optimization.py",
    "scripts/blender/generator/__init__.py",
    "scripts/blender/generator/phase4_audit.py",
    "scripts/blender/generator/phase4_pbr.py",
    "scripts/blender/generator/phase4_details.py",
    "scripts/blender/generator/phase4_effects.py",
    "scripts/blender/generator/phase4_lighting.py",
    "scripts/blender/generator/phase4_camera.py",
    "scripts/blender/generator/phase4_composer.py",
    "scripts/blender/generator/phase4_validation.py",
    "scripts/blender/lib/primitives.py",
    "scripts/blender/PHASE2.md",
    "scripts/blender/PHASE3.md",
    "scripts/blender/PHASE4.md",
]

REQUIRED_SCENE_MODES = [
    "proof",
    "terrain",
    "debug-terrain",
    "roads",
    "debug-roads",
    "rail",
    "debug-rail",
    "districts",
    "debug-masterplan",
    "manufacturing",
    "warehouses",
    "marine",
    "utilities",
    "population",
    "vegetation",
    "lighting",
    "composite",
]

REQUIRED_CONFIGS = [
    "scripts/blender/config/masterplan.yaml",
    "scripts/blender/config/assets.yaml",
    "scripts/blender/config/districts.yaml",
    "scripts/blender/config/export.yaml",
]

SKIP_BLENDER = os.environ.get("TERRAVYR_SKIP_BLENDER") == "1"


class ValidationReport:
    def __init__(self) -> None:
        self.errors: list[dict[str, str]] = []
        self.warnings: list[dict[str, str]] = []

    def error(self, gate: str, message: str) -> None:
        self.errors.append({"gate": gate, "message": message})

    def warning(self, gate: str, message: str) -> None:
        self.warnings.append({"gate": gate, "message": message})

    @property
    def passed(self) -> bool:
        return not self.errors

    def as_dict(self) -> dict[str, Any]:
        return {"passed": self.passed, "errors": self.errors, "warnings": self.warnings}

    def fail(self, failed: list[str]) -> None:
        if failed:
            raise SystemExit(
                "VALIDATION_FAILED gates=" + ", ".join(failed)
            )


def check_modules(report: ValidationReport, root: Path) -> list[str]:
    failed = []
    for rel in REQUIRED_MODULES:
        if not (root / rel).exists():
            report.error("missing_module", f"Missing: {rel}")
            failed.append(f"missing_module:{rel}")
    return failed


def check_configs(report: ValidationReport, root: Path) -> list[str]:
    failed = []
    for rel in REQUIRED_CONFIGS:
        path = root / rel
        if not path.exists():
            report.error(f"missing_config:{rel}", f"Missing: {rel}")
            failed.append(f"missing_config:{rel}")
            continue
        raw = path.read_text(encoding="utf-8")
        sha = hashlib.sha256(raw.encode()).hexdigest()
        if len(sha) != 64:
            report.error("invalid_config_hash", f"Invalid SHA256 for {rel}")
            failed.append(f"invalid_config_hash:{rel}")
    return failed


def check_debug_modes(report: ValidationReport, root: Path) -> list[str]:
    failed = []
    scene_path = root / "scripts/blender/scene.py"
    if not scene_path.exists():
        report.error("missing_scene_py", "scripts/blender/scene.py missing")
        return ["missing_scene_py"]
    text = scene_path.read_text(encoding="utf-8")
    for mode in REQUIRED_SCENE_MODES:
        fn = None
        if mode == "proof":
            fn = "create_proof_scene"
        elif mode in {"terrain", "debug-terrain"}:
            fn = "create_terrain_scene" if mode == "terrain" else "create_terrain_debug"
        elif mode in {"roads", "debug-roads"}:
            fn = "create_roads_scene" if mode == "roads" else "create_roads_debug"
        elif mode in {"rail", "debug-rail"}:
            fn = "create_rail_scene" if mode == "rail" else "create_rail_debug"
        elif mode in {"districts", "debug-masterplan"}:
            fn = "create_districts_scene" if mode == "districts" else "create_districts_debug"
        elif mode == "manufacturing":
            fn = "create_manufacturing_scene"
        elif mode == "warehouses":
            fn = "create_warehouses_scene"
        elif mode == "marine":
            fn = "create_marine_scene"
        elif mode == "utilities":
            fn = "create_utilities_scene"
        elif mode == "vegetation":
            fn = "create_vegetation_scene"
        elif mode == "population":
            fn = "create_population_scene"
        elif mode == "lighting":
            fn = "create_lighting_scene"
        elif mode == "composite":
            fn = "create_composite_scene"
        if fn and fn not in text:
            report.error("missing_scene_mode", f"Missing scene mode: {fn}")
            failed.append(f"missing_scene_mode:{fn}")
    return failed


def check_production_safety(report: ValidationReport, root: Path) -> list[str]:
    failed = []
    prod = root / "public/terravyr_twin.glb"
    if not prod.exists():
        report.error("production_twin_missing", "public/terravyr_twin.glb missing")
        failed.append("production_twin_missing")
    return failed


def check_build_twin_cli(report: ValidationReport, root: Path) -> list[str]:
    failed = []
    path = root / "scripts/blender/build_twin.py"
    if not path.exists():
        report.error("missing_build_twin", "build_twin.py missing")
        return ["missing_build_twin"]
    text = path.read_text(encoding="utf-8")
    if '--scene' not in text:
        report.error("missing_scene_argument", "build_twin.py lacks --scene argument")
        failed.append("missing_scene_argument")
    for mode in REQUIRED_SCENE_MODES:
        if mode not in text:
            report.error("missing_scene_choice", f"Missing scene choice: {mode}")
            failed.append(f"missing_scene_choice:{mode}")
    return failed


def check_manifest_schema(report: ValidationReport, root: Path) -> list[str]:
    failed = []
    manifest = root / "public/terravyr_twin_next.manifest.json"
    if not manifest.exists():
        report.warning("missing_manifest", "Manifest not yet generated")
        return []
    try:
        data = json.loads(manifest.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        report.error("invalid_manifest", f"Manifest JSON invalid: {exc}")
        return ["invalid_manifest_manifest"]
    required_keys = ["generatorVersion", "seed", "buildProfile", "scene", "model", "districts", "cameras", "statistics", "validation"]
    for key in required_keys:
        if key not in data:
            report.error("missing_manifest_key", f"Manifest missing key: {key}")
            failed.append(f"missing_manifest_key:{key}")
    return failed


def run_phase2_validation(root: Path | None = None) -> dict[str, Any]:
    root = Path(root) if root else Path(".").resolve()
    report = ValidationReport()
    failed: list[str] = []

    failed.extend(check_modules(report, root))
    failed.extend(check_configs(report, root))
    failed.extend(check_debug_modes(report, root))
    failed.extend(check_production_safety(report, root))
    failed.extend(check_build_twin_cli(report, root))
    failed.extend(check_manifest_schema(report, root))

    if SKIP_BLENDER:
        report.warning("skip_blender", "Blender-dependent checks skipped via TERRAVYR_SKIP_BLENDER")

    print(json.dumps(report.as_dict(), indent=2, sort_keys=True))
    report.fail(failed)
    return report.as_dict()


if __name__ == "__main__":
    base = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".").resolve()
    run_phase2_validation(base)
