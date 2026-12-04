"""Configuration loading for the Terravyr twin generator."""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
from pathlib import Path
from typing import Any

from .yaml_loader import parse_yaml_text


CONFIG_FILES = (
    "masterplan.yaml",
    "assets.yaml",
    "roads.yaml",
    "workers.yaml",
    "districts.yaml",
    "build_profiles.yaml",
    "cameras.yaml",
    "export.yaml",
)


@dataclass(frozen=True)
class ConfigFileInfo:
    path: str
    version: str
    sha256: str
    data: dict[str, Any]


@dataclass(frozen=True)
class GeneratorConfig:
    config_dir: Path
    profile_name: str
    profile: dict[str, Any]
    seed: int
    files: dict[str, ConfigFileInfo]
    data: dict[str, dict[str, Any]]
    export_model: str
    export_manifest: str


def load_generator_config(config_dir: str | Path, profile_name: str) -> GeneratorConfig:
    root = Path(config_dir)
    files: dict[str, ConfigFileInfo] = {}
    data: dict[str, dict[str, Any]] = {}

    for file_name in CONFIG_FILES:
        path = root / file_name
        raw = path.read_text(encoding="utf-8")
        parsed = parse_yaml_text(raw)
        version = str(parsed.get("version", ""))
        files[file_name] = ConfigFileInfo(
            path=str(path),
            version=version,
            sha256=hashlib.sha256(raw.encode("utf-8")).hexdigest(),
            data=parsed,
        )
        data[file_name] = parsed

    masterplan = data["masterplan.yaml"]
    profiles = data["build_profiles.yaml"].get("profiles", {})
    if not isinstance(profiles, dict):
        raise ValueError("build_profiles.yaml must contain a profiles mapping")
    if profile_name not in profiles:
        raise ValueError(f"Unknown build profile: {profile_name}")

    generator = masterplan.get("generator", {})
    if not isinstance(generator, dict):
        raise ValueError("masterplan.yaml generator must be a mapping")

    export = data["export.yaml"].get("export", {})
    if not isinstance(export, dict):
        raise ValueError("export.yaml export must be a mapping")

    return GeneratorConfig(
        config_dir=root,
        profile_name=profile_name,
        profile=profiles[profile_name],
        seed=int(generator.get("seed", 0)),
        files=files,
        data=data,
        export_model=str(export.get("model", "")),
        export_manifest=str(export.get("manifest", "")),
    )
