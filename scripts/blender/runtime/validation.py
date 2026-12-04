"""Phase 5L — Runtime validation gates."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List


class ValidationReport:
    def __init__(self):
        self.errors: List[Dict[str, str]] = []
        self.warnings: List[Dict[str, str]] = []

    def error(self, gate: str, message: str) -> None:
        self.errors.append({"gate": gate, "message": message})

    def warning(self, gate: str, message: str) -> None:
        self.warnings.append({"gate": gate, "message": message})

    @property
    def passed(self) -> bool:
        return not self.errors

    def as_dict(self) -> Dict[str, Any]:
        return {"passed": self.passed, "errors": self.errors, "warnings": self.warnings}

    def fail(self, failed: List[str]) -> None:
        if failed:
            raise SystemExit("VALIDATION_FAILED gates=" + ", ".join(failed))


def _load_json(path: Path) -> Dict[str, Any]:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def validate_phase5_runtime(root: Path) -> Dict[str, Any]:
    report = ValidationReport()
    failed: List[str] = []

    required_files = [
        "public/terravyr_twin_next.metadata.json",
        "public/terravyr_twin_next.analytics.json",
        "public/terravyr_twin_next.routes.json",
        "public/terravyr_twin_next.incidents.json",
        "public/terravyr_twin_next.ai.json",
    ]

    for rel in required_files:
        path = root / rel
        if not path.exists():
            report.error("missing_runtime_file", f"Missing: {rel}")
            failed.append(f"missing_runtime_file:{rel}")
            continue
        try:
            data = _load_json(path)
        except json.JSONDecodeError as exc:
            report.error("invalid_json", f"Invalid JSON in {rel}: {exc}")
            failed.append(f"invalid_json:{rel}")
            continue

        expected_version = "2026.07.04"
        if data.get("version") != expected_version:
            report.warning("version_mismatch", f"{rel} version mismatch: {data.get('version')}")

    manifest = _load_json(root / "public/terravyr_twin_next.manifest.json")
    if manifest.get("phase") != "phase4":
        report.warning("manifest_phase", "Manifest phase is not phase4")

    return report.as_dict()


def run_phase5_validation(root: Path | None = None) -> Dict[str, Any]:
    root = Path(root) if root else Path(".").resolve()
    result = validate_phase5_runtime(root)
    print(json.dumps(result, indent=2, sort_keys=True))
    if not result["passed"]:
        raise SystemExit(1)
    return result


if __name__ == "__main__":
    import sys
    base = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".").resolve()
    run_phase5_validation(base)
