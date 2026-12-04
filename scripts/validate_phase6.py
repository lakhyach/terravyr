"""Phase 6H — Security, integrity, and compatibility validation."""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def _load_json(path: Path) -> Any:
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return None


def _file_sha256(path: Path) -> str | None:
    if not path.exists():
        return None
    return hashlib.sha256(path.read_bytes()).hexdigest()


def validate_phase6(root: Path | None = None) -> dict[str, Any]:
    root = Path(root) if root else ROOT
    errors = []
    warnings = []

    manifest = _load_json(root / "public" / "terravyr_twin_next.manifest.json")
    if not manifest:
        errors.append({"gate": "missing_manifest", "message": "Manifest missing"})
    else:
        for key in ["generatorVersion", "seed", "buildProfile", "scene", "phase", "model", "validation", "statistics"]:
            if key not in manifest:
                warnings.append({"gate": "manifest_schema", "message": f"Missing manifest key: {key}"})

    glb = root / "public" / "terravyr_twin_next.glb"
    if not glb.exists():
        warnings.append({"gate": "missing_glb", "message": "GLB artifact not present in repo"})

    runtime_files = [
        "public/terravyr_twin_next.metadata.json",
        "public/terravyr_twin_next.analytics.json",
        "public/terravyr_twin_next.routes.json",
        "public/terravyr_twin_next.incidents.json",
        "public/terravyr_twin_next.ai.json",
    ]
    for rel in runtime_files:
        path = root / rel
        data = _load_json(path)
        if data is None:
            errors.append({"gate": "missing_runtime_artifact", "message": f"Missing: {rel}"})
            continue
        if data.get("version") != "2026.07.04":
            warnings.append({"gate": "runtime_version", "message": f"{rel} version mismatch"})

    release = _load_json(root / "public" / "terravyr_twin_next.release.json")
    if not release:
        warnings.append({"gate": "missing_release_manifest", "message": "Release manifest missing"})

    return {
        "passed": not errors,
        "errors": errors,
        "warnings": warnings,
        "summary": {
            "errorCount": len(errors),
            "warningCount": len(warnings),
            "manifestPresent": manifest is not None,
            "releaseManifestPresent": release is not None,
            "runtimeArtifactsPresent": all((root / rel).exists() for rel in runtime_files),
        },
    }


if __name__ == "__main__":
    result = validate_phase6()
    print(json.dumps(result, indent=2, sort_keys=True))
    if not result["passed"]:
        raise SystemExit(1)
