"""Camera preset helpers."""

from __future__ import annotations

from typing import Any


def camera_manifest(cameras_config: dict[str, Any]) -> dict[str, Any]:
    cameras = cameras_config.get("cameras", cameras_config)
    return {
        name: {
            "position": [values["x"], values["y"], values["z"]],
            "target": [values["targetX"], values["targetY"], values["targetZ"]],
            "fov": values["fov"],
        }
        for name, values in cameras.items()
    }
