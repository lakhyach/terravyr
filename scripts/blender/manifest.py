"""Manifest writer for Terravyr generated twin artifacts."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def build_manifest(
    *,
    generator_version: str,
    seed: int,
    profile_name: str,
    files: dict[str, Any],
    model_path: str,
    validation: dict[str, Any],
    statistics: dict[str, Any],
    districts: dict[str, Any],
    cameras: dict[str, Any],
    scene: str = "proof",
    asset_audit: dict[str, Any] | None = None,
    phase: str = "phase2",
) -> dict[str, Any]:
    manifest = {
        "generatorVersion": generator_version,
        "exportTime": datetime.now(timezone.utc).isoformat(),
        "seed": seed,
        "buildProfile": profile_name,
        "scene": scene,
        "phase": phase,
        "config": {
            name: {
                "version": info.version,
                "sha256": info.sha256,
            }
            for name, info in files.items()
        },
        "model": model_path,
        "districts": districts,
        "cameras": cameras,
        "statistics": statistics,
        "validation": validation,
    }
    if asset_audit is not None:
        manifest["assetAudit"] = asset_audit
    return manifest


def write_manifest(path: str | Path, manifest: dict[str, Any]) -> None:
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(manifest, indent=2, sort_keys=True), encoding="utf-8")
