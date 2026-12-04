"""Phase 6E — Automated regression and runtime tests."""

from __future__ import annotations

import json
import random
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def _load_json(path: Path) -> Any:
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def test_deterministic_output() -> bool:
    from scripts.blender.generator.districts import build_masterplan
    a = build_masterplan(123456)
    b = build_masterplan(123456)
    return a == b


def test_phase5_artifacts_exist() -> bool:
    public = ROOT / "public"
    required = [
        "terravyr_twin_next.metadata.json",
        "terravyr_twin_next.analytics.json",
        "terravyr_twin_next.routes.json",
        "terravyr_twin_next.incidents.json",
        "terravyr_twin_next.ai.json",
    ]
    missing = [name for name in required if not (public / name).exists()]
    return not missing


def test_manifest_fields() -> bool:
    manifest = _load_json(ROOT / "public" / "terravyr_twin_next.manifest.json")
    if not manifest:
        return False
    required_keys = ["generatorVersion", "seed", "buildProfile", "scene", "phase", "model", "districts", "validation", "statistics"]
    return all(k in manifest for k in required_keys)


def test_runtime_api_layer() -> bool:
    from scripts.blender.runtime.api.layer import RuntimeAPI
    api = RuntimeAPI(123456, {})
    summary = api.summarize()
    return summary.get("seed") == 123456 and bool(summary.get("availableDomains"))


def test_adapters_interface() -> bool:
    from scripts.blender.runtime.adapters.live import get_adapter
    adapter = get_adapter("erp", 123456, district_id="manufacturing")
    read = adapter.read()
    health = adapter.health()
    return isinstance(read, dict) and isinstance(health, dict)


def test_observability_records_markers() -> bool:
    from scripts.blender.runtime.observability import RuntimeObservability
    obs = RuntimeObservability(123456)
    obs.mark("test", {"foo": "bar"})
    snap = obs.snapshot()
    return snap.get("markerCount") == 1 and bool(snap.get("markers"))


def run_tests() -> dict[str, Any]:
    results = {
        "deterministicOutput": test_deterministic_output(),
        "phase5ArtifactsExist": test_phase5_artifacts_exist(),
        "manifestFields": test_manifest_fields(),
        "runtimeApiLayer": test_runtime_api_layer(),
        "adaptersInterface": test_adapters_interface(),
        "observabilityRecordsMarkers": test_observability_records_markers(),
    }
    failed = [name for name, passed in results.items() if not passed]
    return {"passed": not failed, "results": results, "failed": failed}


if __name__ == "__main__":
    result = run_tests()
    print(json.dumps(result, indent=2, sort_keys=True))
    if not result["passed"]:
        raise SystemExit(1)
