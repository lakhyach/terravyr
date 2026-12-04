"""Asset registry and fallback policy for the twin generator."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class AssetResolution:
    ok: bool
    asset_key: str
    path: str | None
    severity: str
    message: str


class AssetRegistry:
    def __init__(self, data: dict[str, Any], project_root: str | Path | None = None):
        self.assets = data.get("assets", {})
        self.project_root = Path(project_root) if project_root else None

    def _exists(self, path_value: str | None) -> bool:
        if not path_value:
            return False
        if path_value == "generated":
            return True
        path = Path(path_value)
        if self.project_root and not path.is_absolute():
            path = self.project_root / path
        return path.exists()

    def resolve(self, asset_key: str) -> AssetResolution:
        return self._resolve(asset_key, set())

    def _resolve(self, asset_key: str, seen: set[str]) -> AssetResolution:
        if asset_key in seen:
            return AssetResolution(False, asset_key, None, "critical", f"Asset fallback cycle detected: {asset_key}")
        seen.add(asset_key)

        if asset_key not in self.assets:
            return AssetResolution(False, asset_key, None, "critical", f"Asset key is not registered: {asset_key}")

        entry = self.assets[asset_key]
        path_value = entry.get("path")
        required = bool(entry.get("required", False))
        fallback = entry.get("fallback")

        if self._exists(path_value):
            return AssetResolution(True, asset_key, path_value, "ok", f"Asset resolved: {asset_key}")

        if fallback:
            fallback_resolution = self._resolve(str(fallback), seen)
            if fallback_resolution.ok:
                return AssetResolution(
                    True,
                    fallback_resolution.asset_key,
                    fallback_resolution.path,
                    "warning",
                    f"Used fallback {fallback} for missing asset {asset_key}",
                )
            if required:
                return AssetResolution(
                    False,
                    asset_key,
                    path_value,
                    "critical",
                    f"Required asset missing and fallback failed: {asset_key}; {fallback_resolution.message}",
                )

        if required:
            return AssetResolution(False, asset_key, path_value, "critical", f"Required asset missing: {asset_key}")

        return AssetResolution(True, asset_key, path_value, "warning", f"Optional asset missing and skipped: {asset_key}")

    def audit(self) -> list[dict[str, Any]]:
        results = []
        for key in self.assets:
            res = self.resolve(key)
            results.append(
                {
                    "assetKey": key,
                    "ok": res.ok,
                    "path": res.path,
                    "severity": res.severity,
                    "message": res.message,
                }
            )
        return results
